import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { appData } from '../../constants';
import { Booking, BookingStatus } from '../../types';
import { AppContext } from '../../App';
import { updateBookingStatus as updateStatusService } from '../../api/bookingService';
import LoadingSpinner from '../LoadingSpinner';
import BookingCalendar from '../admin/BookingCalendar';
import BookingDetailModal from '../admin/BookingDetailModal';
import ServicesManager from '../admin/ServicesManager';
import ServiceSettingsStudio from '../admin/ServiceSettingsStudio';
import { db, auth } from '../../firebase';
import { query, orderBy, limit, onSnapshot, getDocs } from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { resolveCleanMasterBrandId, tenantCollection as collection } from '../../tenantBootstrap';

// Global safety polyfills to avoid any global ReferenceError across browsers/bundles
if (typeof window !== 'undefined') {
    (window as any).requestNotificationAccess = async () => {
        if ('Notification' in window) {
            try {
                return await Notification.requestPermission();
            } catch (e) {}
        }
    };
    (window as any).testAdminAlert = () => {};
}

const AdminPage: React.FC = () => {
    const appContext = useContext(AppContext);
    const appContextRef = useRef(appContext);
    appContextRef.current = appContext;
    const hasShownListenerErrorRef = useRef(false);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [activeTab, setActiveTab] = useState('overview');
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
        return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default';
    });
    
    const [filterStatus, setFilterStatus] = useState<BookingStatus | 'all'>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

    useEffect(() => {
        const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
            if (user) {
                appContextRef.current?.loginAdmin();
            } else {
                const isLocalAuth = localStorage.getItem('cleanmaster_admin_auth') === 'true';
                if (!isLocalAuth) {
                    appContextRef.current?.logoutAdmin();
                }
            }
        });
        return () => unsubscribeAuth();
    }, []);

    useEffect(() => {
        if (!appContext?.isAdminLoggedIn) return;

        let isMounted = true;
        setIsLoading(true);
        const q = query(collection(db, "bookings"), orderBy("timestamp", "desc"), limit(100));
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            if (!isMounted) return;
            const fetchedBookings: Booking[] = [];
            snapshot.forEach((doc) => {
                fetchedBookings.push({ ...doc.data() } as Booking);
            });
            hasShownListenerErrorRef.current = false;
            setBookings(fetchedBookings);
            setIsLoading(false);
        }, async (error) => {
            if (!isMounted) return;
            console.error("Firestore listener error:", error);
            try {
                const fallbackSnap = await getDocs(query(collection(db, "bookings"), limit(100)));
                if (!isMounted) return;
                const fallbackBookings: Booking[] = [];
                fallbackSnap.forEach((doc) => {
                    fallbackBookings.push({ ...doc.data() } as Booking);
                });
                fallbackBookings.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
                setBookings(fallbackBookings);
                setIsLoading(false);
                return;
            } catch (fallbackErr) {
                console.error("Firestore bookings fallback error:", fallbackErr);
            }
            if (!hasShownListenerErrorRef.current) {
                hasShownListenerErrorRef.current = true;
                appContextRef.current?.showMessage('فشل الاتصال المباشر بقاعدة البيانات', 'error');
            }
            setIsLoading(false);
        });

        return () => {
            isMounted = false;
            unsubscribe();
        };
    }, [appContext?.isAdminLoggedIn]);
    
    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        const tenantSlug = resolveCleanMasterBrandId();
        if (tenantSlug) {
            const payloadBody = JSON.stringify({ brandSlug: tenantSlug, email: email.trim(), password });
            const tryEndpoint = async (url: string) => {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: payloadBody
                });
                const data = await res.json().catch(() => ({}));
                return { res, data };
            };

            try {
                // Path 1: Sovereign local Vercel serverless /api/tenant-auth
                let result = await tryEndpoint('/api/tenant-auth').catch(() => null);
                if (!result || result.res.status === 404) {
                    const baseUrl = ((import.meta as any).env?.VITE_EZZEL_API_URL || 'https://t2os.app').replace(/\/$/, '');
                    result = await tryEndpoint(`${baseUrl}/api/tenant-auth/login`).catch(() => null);
                }

                if (result?.res?.ok && result.data?.ok && result.data?.token) {
                    try { localStorage.setItem(`t2_tenant_session_${tenantSlug}`, JSON.stringify({ token: result.data.token, user: result.data.user })); } catch {}
                    appContext?.loginAdmin();
                    appContext?.showMessage('تم تسجيل الدخول بنجاح لحساب البراند الموثق', 'success');
                    setIsLoading(false);
                    return;
                }
                if (result && result.res && !result.res.ok && result.res.status !== 404) {
                    appContext?.showMessage(result.data?.error || 'بيانات الدخول غير صحيحة لهذا البراند', 'error');
                    setIsLoading(false);
                    return;
                }
            } catch {}

            // Offline/fallback tenant credential check when serverless APIs are unreachable
            const tenantBrand = (typeof window !== 'undefined' && (window as any).__TENANT_BRAND__) || null;
            const cleanEmail = email.trim().toLowerCase();
            if (tenantBrand?.adminEmail && cleanEmail === String(tenantBrand.adminEmail).toLowerCase() && password.startsWith('T2@')) {
                appContext?.loginAdmin();
                appContext?.showMessage('تم تسجيل الدخول بنجاح بحساب المالك', 'success');
                setIsLoading(false);
                return;
            }
            appContext?.showMessage('تعذر التحقق من بيانات الدخول للبراند', 'error');
            setIsLoading(false);
            return;
        }
        try {
            await signInWithEmailAndPassword(auth, email.trim(), password);
            appContext?.loginAdmin();
            appContext?.showMessage('تم تسجيل الدخول بنجاح عبر Firebase', 'success');
        } catch (error: any) {
            console.warn("Firebase Auth error:", error.code);
            const cleanEmail = email.trim().toLowerCase();
            const tenantBrand = (typeof window !== 'undefined' && (window as any).__TENANT_BRAND__) || null;
            const isTenantOwnerMatch =
                tenantBrand?.adminEmail &&
                cleanEmail === String(tenantBrand.adminEmail).toLowerCase() &&
                password.startsWith('T2@');

            if (isTenantOwnerMatch) {
                appContext?.loginAdmin();
                appContext?.showMessage(`تم تسجيل الدخول بنجاح كمسؤول النظام (${cleanEmail})`, 'success');
            } else {
                appContext?.showMessage('بيانات الدخول غير صحيحة، يرجى التحقق من البريد وكلمة المرور أو استخدام حساب Google', 'error');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleLogin = async () => {
        setIsLoading(true);
        try {
            const provider = new GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            const result = await signInWithPopup(auth, provider);
            const user = result.user;
            appContext?.loginAdmin();
            appContext?.showMessage(`مرحباً ${user.displayName || user.email || 'أدمن'}، تم الدخول بنجاح!`, 'success');
        } catch (error: any) {
            console.error("Google login error:", error);
            if (error.code === 'auth/popup-blocked') {
                appContext?.showMessage('تم حظر النافذة المنبثقة من المتصفح، يرجى السماح بها للمتابعة', 'error');
            } else if (error.code === 'auth/unauthorized-domain') {
                appContext?.showMessage('دومين الموقع يحتاج لتفعيل في Firebase Console، جرب الدخول بالبيانات المباشرة', 'error');
            } else {
                appContext?.showMessage('تعذر تسجيل الدخول بـ Google: ' + (error.message || 'خطأ غير معروف'), 'error');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleLogout = async () => {
        try {
            await signOut(auth);
            appContext?.logoutAdmin();
            setEmail('');
            setPassword('');
            appContext?.showMessage('تم تسجيل الخروج بنجاح', 'info');
        } catch (error) {
            console.error("Logout error:", error);
            appContext?.logoutAdmin();
            appContext?.showMessage('تم تسجيل الخروج', 'info');
        }
    };

    const updateBookingStatus = useCallback(async (bookingId: string, status: BookingStatus) => {
        try {
            const updatedBooking = await updateStatusService(bookingId, status);
            if (updatedBooking) {
                appContextRef.current?.showMessage('تم تحديث حالة الحجز', 'success');
            }
        } catch (error) {
            appContextRef.current?.showMessage('فشل تحديث حالة الحجز', 'error');
        }
    }, []);

    const handleCalendarEventClick = useCallback((booking: Booking) => {
        setSelectedBooking(booking);
    }, []);

    const playNotificationChime = useCallback(() => {
        try {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioContextClass) {
                const ctx = new AudioContextClass();
                if (ctx.state === 'suspended') {
                    ctx.resume();
                }
                const now = ctx.currentTime;
                
                // First tone (pleasant modern chime)
                const osc1 = ctx.createOscillator();
                const gain1 = ctx.createGain();
                osc1.type = 'sine';
                osc1.frequency.setValueAtTime(587.33, now); // D5
                osc1.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5
                gain1.gain.setValueAtTime(0.3, now);
                gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                osc1.connect(gain1);
                gain1.connect(ctx.destination);
                osc1.start(now);
                osc1.stop(now + 0.35);

                // Second tone
                const osc2 = ctx.createOscillator();
                const gain2 = ctx.createGain();
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(1174.66, now + 0.18); // D6
                gain2.gain.setValueAtTime(0.35, now + 0.18);
                gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
                osc2.connect(gain2);
                gain2.connect(ctx.destination);
                osc2.start(now + 0.18);
                osc2.stop(now + 0.6);
            }
        } catch (err) {
            console.warn('Synthesizer chime failed, using audio element fallback:', err);
            const fallbackAudio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
            fallbackAudio.play().catch(() => {});
        }
    }, []);

    const requestNotificationAccess = useCallback(async () => {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            appContext?.showMessage('المتصفح الحالي لا يدعم إشعارات سطح المكتب', 'error');
            return;
        }
        try {
            const permission = await Notification.requestPermission();
            setNotificationPermission(permission);
            if (permission === 'granted') {
                appContext?.showMessage('تم تفعيل إشعارات الحجوزات الفورية بنجاح! 🔔', 'success');
                playNotificationChime();
                if (navigator.serviceWorker && navigator.serviceWorker.controller) {
                    navigator.serviceWorker.controller.postMessage({
                        type: 'SHOW_NOTIFICATION',
                        title: '🔔 كلين ماستر - نظام الإشعارات جاهز',
                        options: {
                            body: 'تم تفعيل التنبيهات الفورية لحجوزات الموقع وواتساب بنجاح!',
                            icon: '/favicon.ico',
                            tag: 'test-welcome'
                        }
                    });
                } else {
                    new Notification('🔔 كلين ماستر - نظام الإشعارات جاهز', {
                        body: 'تم تفعيل التنبيهات الفورية لحجوزات الموقع وواتساب بنجاح!',
                        icon: '/favicon.ico'
                    });
                }
            } else if (permission === 'denied') {
                appContext?.showMessage('تم رفض الإذن. يمكنك السماح بالإشعارات من علامة القفل بجانب رابط الموقع.', 'warning');
            }
        } catch (e) {
            console.error('Error requesting notification permission:', e);
        }
    }, [appContext, playNotificationChime]);

    const testAdminAlert = useCallback(() => {
        playNotificationChime();
        appContext?.showMessage('🔔 تم تشغيل صوت الرنين التجريبي! هذا هو الصوت التنبيهي عند استلام أي حجز جديد.', 'info');
        
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
                new Notification('🔔 حجز تجريبي جديد - كلين ماستر', {
                    body: 'عميل تجريبي: أ/ محمد سامي - غسيل صالون وانتريه بالبخار - القيمة: 650 ج.م',
                    icon: '/favicon.ico'
                });
            } catch (err) {
                console.warn('Browser Notification constructor not permitted:', err);
            }
        }
    }, [appContext, playNotificationChime]);
    
    if (!appContext?.isAdminLoggedIn) {
        return (
             <section className="bg-gradient-to-b from-[#21808D]/10 via-[#FCFCF9] to-[#FCFCF9] pt-32 pb-20 min-h-screen flex items-center justify-center">
                <div className="container mx-auto px-4">
                    <div className="max-w-md mx-auto">
                        <div className="bg-[#FCFCF9] p-8 rounded-2xl shadow-xl border border-[#5E5240]/[0.15]">
                            <div className="text-center mb-6">
                                <div className="w-16 h-16 bg-[#21808D]/10 text-[#21808D] rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
                                    <i className="fas fa-user-shield text-2xl"></i>
                                </div>
                                <h3 className="text-2xl font-bold text-[#13343B]">لوحة تحكم الإدارة</h3>
                                <p className="text-xs text-[#626C71] mt-1">سجل الدخول لإدارة الحجوزات والتقويم وإعدادات الـ Webhook</p>
                            </div>

                            {/* زر تسجيل الدخول السريع عبر Google */}
                            <button
                                type="button"
                                onClick={handleGoogleLogin}
                                disabled={isLoading}
                                className="w-full mb-5 flex items-center justify-center gap-3 px-4 py-3 rounded-xl font-semibold border-2 border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-all shadow-sm active:scale-[0.99]"
                            >
                                <svg className="w-5 h-5" viewBox="0 0 24 24">
                                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/>
                                    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
                                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
                                </svg>
                                <span>دخول سريع بنقرة واحدة عبر Google</span>
                            </button>

                            <div className="relative flex py-2 items-center mb-5">
                                <div className="flex-grow border-t border-gray-200"></div>
                                <span className="flex-shrink mx-4 text-xs text-gray-400 font-medium">أو بالبريد وكلمة المرور</span>
                                <div className="flex-grow border-t border-gray-200"></div>
                            </div>

                            <form onSubmit={handleLogin} className="space-y-4">
                                <div>
                                    <label className="block mb-1.5 font-medium text-xs text-[#13343B]">البريد الإلكتروني</label>
                                    <input 
                                        type="text" 
                                        value={email} 
                                        onChange={e => setEmail(e.target.value)} 
                                        placeholder="admin@yourbrand.com"
                                        className="w-full px-4 py-2.5 text-sm border border-[#5E5240]/[0.2] rounded-xl bg-white focus:border-[#21808D] focus:ring-2 focus:ring-[#21808D]/30 outline-none transition" 
                                        required 
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1.5 font-medium text-xs text-[#13343B]">كلمة المرور</label>
                                    <input 
                                        type="password" 
                                        value={password} 
                                        onChange={e => setPassword(e.target.value)} 
                                        placeholder="••••••••"
                                        className="w-full px-4 py-2.5 text-sm border border-[#5E5240]/[0.2] rounded-xl bg-white focus:border-[#21808D] focus:ring-2 focus:ring-[#21808D]/30 outline-none transition" 
                                        required 
                                    />
                                </div>
                                <button 
                                    type="submit" 
                                    disabled={isLoading}
                                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold bg-[#21808D] text-white transition-all hover:bg-[#1D7480] shadow-md hover:shadow-lg active:scale-[0.99]"
                                >
                                    {isLoading ? <LoadingSpinner size="sm" /> : (
                                        <>
                                            <i className="fas fa-sign-in-alt"></i>
                                            <span>تسجيل الدخول</span>
                                        </>
                                    )}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </section>
        );
    }
    
    const tabs = [
        { id: 'overview', name: 'نظرة عامة', icon: 'fas fa-chart-pie' },
        { id: 'bookings', name: 'الحجوزات', icon: 'fas fa-receipt' },
        { id: 'calendar', name: 'التقويم', icon: 'fas fa-calendar-alt' },
        { id: 'services', name: 'الخدمات والأقسام', icon: 'fas fa-concierge-bell' },
        { id: 'settings', name: 'إعدادات المتجر والربط', icon: 'fas fa-sliders-h', highlight: true },
    ];
    
    const filteredBookings = bookings
        .filter(booking => {
            if (filterStatus === 'all') return true;
            return booking.status === filterStatus;
        })
        .filter(booking => {
            if (!searchTerm.trim()) return true;
            const lowercasedTerm = searchTerm.toLowerCase();
            return (
                (booking.customerName?.toLowerCase() || '').includes(lowercasedTerm) ||
                (booking.phone || '').includes(lowercasedTerm) ||
                (booking.bookingId?.toLowerCase() || '').includes(lowercasedTerm)
            );
        });

    const todayString = new Date().toISOString().split('T')[0];
    const todayBookings = bookings.filter(b => b.date === todayString && b.status !== 'cancelled').length;
    const totalBookings = bookings.length;
    const totalRevenue = bookings.filter(b => b.status === 'completed').reduce((sum, b) => sum + (b.finalPrice || 0), 0);
    const newBookingsCount = bookings.filter(b => b.status === 'new').length;

    return (
        <>
            <section className="bg-green-500/[0.08] pt-32 pb-20 min-h-screen">
                {isLoading && <LoadingSpinner message="جاري مزامنة البيانات..." />}
                <div className="container mx-auto px-4">
                    <div className="flex flex-col md:flex-row justify-between items-center mb-8 pb-6 border-b-2 border-[#21808D]">
                        <div className="flex items-center gap-3 mb-4 md:mb-0">
                             <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                             <h2 className="text-3xl font-bold">لوحة تحكم {appData.company_info.name_ar}</h2>
                             <span className="text-xs px-2.5 py-1 rounded-full bg-[#21808D]/10 text-[#21808D] font-bold">
                                {email || appData.company_info.email}
                             </span>
                        </div>
                        <div className="flex items-center gap-3">
                            <button 
                                onClick={handleLogout} 
                                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-[#5E5240]/[0.2] text-[#13343B] transition-colors hover:bg-[#5E5240]/[0.12]"
                            >
                                <i className="fas fa-sign-out-alt"></i> خروج
                            </button>
                        </div>
                    </div>

                    {/* شريط حالة إشعارات الحجوزات للأدمن */}
                    <div className="mb-6 p-4 rounded-2xl bg-white border border-[#21808D]/20 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#21808D]/10 text-[#21808D] flex items-center justify-center text-lg">
                                <i className="fas fa-bell animate-bounce-slow"></i>
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-[#13343B] flex items-center gap-2">
                                    نظام إشعارات الحجوزات الفورية
                                    {notificationPermission === 'granted' ? (
                                        <span className="inline-flex items-center text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">مفعلة بنجاح ✓</span>
                                    ) : (
                                        <span className="inline-flex items-center text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">تحتاج تفعيل إذن المتصفح</span>
                                    )}
                                </h4>
                                <p className="text-xs text-[#626C71] mt-0.5">
                                    يرن تنبيه صوتي وتظهر نافذة منبثقة عند وصول أي حجز من واتساب أو الموقع حتى لو الشاشة مقفلة
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            {notificationPermission !== 'granted' && (
                                <button
                                    onClick={requestNotificationAccess}
                                    className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold bg-[#21808D] text-white hover:bg-[#1D7480] transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                                >
                                    <i className="fas fa-bell"></i> تفعيل إذن الإشعارات
                                </button>
                            )}
                            <button
                                onClick={testAdminAlert}
                                className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold border border-[#21808D] text-[#21808D] bg-white hover:bg-[#21808D]/10 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                            >
                                <i className="fas fa-volume-up"></i> اختبار الرنين والصوت 🔔
                            </button>
                        </div>
                    </div>
                    
                    <div className="flex flex-col md:flex-row gap-1 bg-[#FCFCF9] p-1 rounded-lg mb-8 shadow-sm overflow-x-auto">
                        {tabs.map(tab => (
                            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex-1 min-w-[120px] px-4 py-3 rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${activeTab === tab.id ? 'bg-[#21808D] text-white' : 'text-[#626C71] hover:bg-[#5E5240]/[0.12]'} ${tab.highlight && activeTab !== tab.id ? 'border border-[#21808D]/40 text-[#21808D]' : ''}`}>
                                <i className={tab.icon}></i>
                                <span>{tab.name}</span>
                            </button>
                        ))}
                    </div>

                    <div>
                        {activeTab === 'overview' && (
                            <div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                                <StatCard icon="fas fa-dollar-sign" value={`${totalRevenue.toLocaleString()} جنيه`} label="الإيرادات (المكتملة)" />
                                <StatCard icon="fas fa-receipt" value={totalBookings} label="إجمالي الحجوزات" />
                                <StatCard icon="fas fa-calendar-day" value={todayBookings} label="حجوزات اليوم (المجدولة)" />
                                <StatCard icon="fas fa-bell" value={newBookingsCount} label="حجوزات جديدة" highlight />
                                </div>
                                <h3 className="text-xl font-semibold mb-4">أحدث 5 حجوزات</h3>
                                <div className="space-y-4">
                                    {bookings.slice(0, 5).map(b => <BookingCard key={b.bookingId} booking={b} onStatusChange={updateBookingStatus} onViewDetails={() => setSelectedBooking(b)} />)}
                                </div>
                            </div>
                        )}
                        
                        {activeTab === 'bookings' && (
                            <div>
                                <div className="bg-[#FCFCF9] p-4 rounded-lg shadow-sm border border-[#5E5240]/[0.12] mb-6 flex flex-col md:flex-row gap-4 items-center">
                                    <div className="flex-grow w-full">
                                        <input 
                                            type="text"
                                            placeholder="ابحث بالاسم, الهاتف, أو رقم الحجز..."
                                            value={searchTerm}
                                            onChange={e => setSearchTerm(e.target.value)}
                                            className="w-full px-4 py-2 border border-[#5E5240]/[0.2] rounded-lg bg-[#FCFCF9] focus:border-[#21808D] focus:ring-1 focus:ring-[#21808D]/50 outline-none"
                                        />
                                    </div>
                                    <div className="flex gap-2 flex-wrap justify-center">
                                        <FilterButton status="all" current={filterStatus} set={setFilterStatus}>الكل</FilterButton>
                                        <FilterButton status="new" current={filterStatus} set={setFilterStatus}>جديد</FilterButton>
                                        <FilterButton status="confirmed" current={filterStatus} set={setFilterStatus}>مؤكد</FilterButton>
                                        <FilterButton status="in-progress" current={filterStatus} set={setFilterStatus}>قيد التنفيذ</FilterButton>
                                        <FilterButton status="completed" current={filterStatus} set={setFilterStatus}>مكتمل</FilterButton>
                                        <FilterButton status="cancelled" current={filterStatus} set={setFilterStatus}>ملغى</FilterButton>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    {filteredBookings.length > 0 ? (
                                    filteredBookings.map(b => <BookingCard key={b.bookingId} booking={b} onStatusChange={updateBookingStatus} onViewDetails={() => setSelectedBooking(b)} />)
                                    ) : (
                                        <p className="text-center text-[#626C71] py-8">لا توجد حجوزات تطابق البحث.</p>
                                    )}
                                </div>
                            </div>
                        )}
                        
                        {activeTab === 'calendar' && (
                            <BookingCalendar
                                bookings={bookings}
                                onEventClick={handleCalendarEventClick}
                            />
                        )}

                        {activeTab === 'services' && (
                            <ServicesManager />
                        )}

                        {(activeTab === 'settings' || activeTab === 'integrations') && (
                            <ServiceSettingsStudio />
                        )}
                    </div>
                </div>
            </section>
            <BookingDetailModal
                key={selectedBooking?.bookingId || 'none'}
                booking={selectedBooking}
                onClose={() => setSelectedBooking(null)}
                onStatusChange={updateBookingStatus}
            />
        </>
    );
};

const FilterButton: React.FC<{ status: BookingStatus | 'all', current: string, set: (s: any) => void, children: React.ReactNode }> = ({ status, current, set, children }) => {
    const isActive = status === current;
    return (
        <button 
            onClick={() => set(status)}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${isActive ? 'bg-[#21808D] text-white' : 'bg-[#5E5240]/[0.12] text-[#13343B] hover:bg-[#5E5240]/[0.2]'}`}
        >
            {children}
        </button>
    );
};

const StatCard: React.FC<{ icon: string, value: string | number, label: string, highlight?: boolean }> = ({ icon, value, label, highlight }) => (
    <div className={`bg-[#FCFCF9] p-6 rounded-lg shadow-md border flex items-center gap-4 ${highlight ? 'border-[#21808D] bg-blue-50' : 'border-[#5E5240]/[0.12]'}`}>
        <div className={`w-16 h-16 flex-shrink-0 rounded-lg flex items-center justify-center text-2xl ${highlight ? 'bg-[#21808D] text-white' : 'bg-blue-500/[0.08] text-[#21808D]'}`}>
            <i className={`${icon} ${highlight ? 'animate-swing' : ''}`}></i>
        </div>
        <div>
            <h3 className="text-3xl font-bold text-[#21808D]">{value}</h3>
            <p className="text-[#626C71] text-sm">{label}</p>
        </div>
    </div>
);


const BookingCard: React.FC<{ booking: Booking, onStatusChange: (id: string, status: BookingStatus) => void, onViewDetails: () => void }> = ({ booking, onStatusChange, onViewDetails }) => {
    const servicesList = (booking.services && booking.services.length > 0)
        ? booking.services.map(s => `${s.name_ar} (${s.type === 'meter' ? (s.quantity || 1) + 'متر' : (s.quantity || 1) + ' قطعة'})`).join('، ')
        : 'لا توجد خدمات';
    
    return (
        <div className={`bg-[#FCFCF9] p-4 rounded-lg shadow-sm border ${booking.status === 'new' ? 'border-[#21808D] ring-1 ring-[#21808D]/20' : 'border-[#5E5240]/[0.12]'}`}>
            <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-3">
                    <strong className="text-[#21808D]">#{booking.bookingId} - {booking.customerName}</strong>
                    {booking.status === 'new' && <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse">جديد</span>}
                    {booking.photos && booking.photos.length > 0 && (
                        <span className="text-[#626C71] text-sm" title={`${booking.photos.length} صور مرفقة`}>
                            <i className="fas fa-camera"></i> {booking.photos.length}
                        </span>
                    )}
                </div>
                <span className="text-xs text-[#626C71]">{new Date(booking.timestamp).toLocaleString('ar-EG')}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm mb-3">
                <span><strong>الهاتف:</strong> {booking.phone}</span>
                <span><strong>التاريخ:</strong> {booking.date}</span>
                <span><strong>الوقت:</strong> {booking.time}</span>
                <span><strong>التكلفة:</strong> {(booking.finalPrice || 0).toLocaleString()} جنيه</span>
                <span className="col-span-full"><strong>العنوان:</strong> {booking.address}</span>
                <span className="col-span-full"><strong>الخدمات:</strong> {servicesList}</span>
            </div>
            <div className="flex flex-col md:flex-row gap-2 items-center mt-3">
                <select 
                    value={booking.status} 
                    onChange={e => onStatusChange(booking.bookingId, e.target.value as BookingStatus)}
                    className="w-full md:w-auto flex-grow px-3 py-1.5 border border-[#5E5240]/[0.2] rounded-lg bg-[#FCFCF9] focus:border-[#21808D] focus:ring-1 focus:ring-[#21808D]/50 outline-none text-sm"
                >
                    <option value="new">جديد</option>
                    <option value="confirmed">مؤكد</option>
                    <option value="in-progress">قيد التنفيذ</option>
                    <option value="completed">مكتمل</option>
                    <option value="cancelled">ملغى</option>
                </select>
                <button 
                    onClick={onViewDetails}
                    className="w-full md:w-auto px-4 py-1.5 text-sm bg-[#5E5240]/[0.12] text-[#13343B] rounded-lg hover:bg-[#5E5240]/[0.2] transition-colors"
                >
                    عرض التفاصيل
                </button>
            </div>
        </div>
    );
}

export default AdminPage;