import React, { useState, useEffect, createContext, useRef, useCallback, useMemo } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './components/pages/HomePage';
import OrdersPage from './components/pages/OrdersPage';
import AdminPage from './components/pages/AdminPage';
import PwaInstallBanner from './components/PwaInstallBanner';
import MessageContainer from './components/MessageContainer';
import ChatBot from './components/ChatBot';
import AdminFloatingButton from './components/AdminFloatingButton';
import { Service, Booking } from './types';
import { seedServicesIfEmpty } from './api/servicesApi';
import { loadAndInitPixels, trackPageView } from './api/pixelTracker';
import { db } from './firebase';
import { onSnapshot, query, orderBy, limit, getDoc } from 'firebase/firestore';
import { bootstrapCleanMasterTenant, CleanMasterTenantConfig, resolveCleanMasterBrandId, tenantCollection as collection, tenantDoc, applyTenantIdentity } from './tenantBootstrap';
import { appData } from './constants';

interface Message {
  id: number;
  text: string;
  type: 'info' | 'success' | 'error';
}

interface AppContextType {
  showMessage: (text: string, type?: 'info' | 'success' | 'error') => void;
  openBookingModal: (service?: Service | null) => void;
  openChatBot: () => void;
  toggleChatBot: () => void;
  isChatBotOpen: boolean;
  services: Service[];
  refreshServices: () => Promise<void>;
  settingsVersion: number;
  triggerSettingsRefresh: () => void;
  isAdminLoggedIn: boolean;
  loginAdmin: () => void;
  logoutAdmin: () => void;
}

export const AppContext = createContext<AppContextType | null>(null);

function App() {
  const [isBookingModalOpen, setBookingModalOpen] = useState(false);
  const [isChatBotOpen, setIsChatBotOpen] = useState(false);
  const [preselectedService, setPreselectedService] = useState<Service | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [tenantBrand, setTenantBrand] = useState<CleanMasterTenantConfig | null>(null);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [isTenantReady, setIsTenantReady] = useState(() => {
    const slug = resolveCleanMasterBrandId();
    const norm = String(slug || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    return !(norm && norm !== 'clean-master' && norm !== 'default');
  });

  const triggerSettingsRefresh = useCallback(() => setSettingsVersion(v => v + 1), []);

  const showMessage = useCallback((text: string, type: 'info' | 'success' | 'error' = 'info') => {
    const newMessage = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      text,
      type,
    };
    setMessages(prev => [...prev, newMessage]);
    setTimeout(() => {
      setMessages(prev => prev.filter(m => m.id !== newMessage.id));
    }, 5000);
  }, []);

  const fetchServices = useCallback(async () => {
      try {
          const activeBrandSlug = resolveCleanMasterBrandId();
          const normalized = String(activeBrandSlug || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
          const isIsolatedTenant = Boolean(normalized && normalized !== 'clean-master' && normalized !== 'default');
          if (isIsolatedTenant) {
              setServices(Array.isArray(appData.services) ? [...appData.services] : []);
              return;
          }
          const data = await seedServicesIfEmpty();
          setServices(data);
      } catch (error) {
          console.error("Failed to load services", error);
          showMessage("فشل تحميل قائمة الخدمات", "error");
      }
  }, [showMessage]);

  useEffect(() => {
    const onSettingsUpdated = () => setSettingsVersion(v => v + 1);
    window.addEventListener('tenant-settings-updated', onSettingsUpdated);

    const safetyTimer = window.setTimeout(() => setIsTenantReady(true), 4000);
    let cancelled = false;

    (async () => {
      try {
        const b = await bootstrapCleanMasterTenant();
        if (!cancelled && b) setTenantBrand(b);

        const slug = resolveCleanMasterBrandId() || 'clean-master';
        try {
          const localRaw = localStorage.getItem(`cm_service_settings_${slug}`);
          if (localRaw) {
            applyTenantIdentity(JSON.parse(localRaw));
          }
        } catch {}

        try {
          const settingsRes = await fetch(`/api/tenant-auth?action=get-settings&brandSlug=${encodeURIComponent(slug)}`, {
            signal: AbortSignal.timeout(4000),
          });
          if (settingsRes.ok) {
            const parsed = await settingsRes.json().catch(() => null);
            if (parsed?.ok && parsed?.settings) {
              applyTenantIdentity(parsed.settings);
            }
          }
        } catch {}

        // Hydrate custom service settings saved in Firestore service_settings/main if accessible
        try {
          const snap = await getDoc(tenantDoc(db, 'service_settings', 'main'));
          if (snap.exists()) {
            applyTenantIdentity(snap.data() as any);
          }
        } catch {}
        await fetchServices();
        if (!cancelled) setSettingsVersion(v => v + 1);
      } finally {
        window.clearTimeout(safetyTimer);
        if (!cancelled) setIsTenantReady(true);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      window.removeEventListener('tenant-settings-updated', onSettingsUpdated);
    };
  }, [fetchServices]);
  
  const location = useLocation();
  const navigate = useNavigate();

  // Admin State Persistence
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => {
    return localStorage.getItem('cleanmaster_admin_auth') === 'true';
  });

  useEffect(() => {
    const onSsoLogin = () => {
      setIsAdminLoggedIn(true);
      const slugMatch = (window.location.pathname || '').match(/^\/b\/([^/?#]+)/i);
      const targetAdmin = slugMatch?.[1] ? `/b/${slugMatch[1]}/admin` : '/admin';
      if (!window.location.pathname.endsWith('/admin')) {
        navigate(targetAdmin, { replace: true });
      }
    };
    window.addEventListener('cleanmaster-sso-login', onSsoLogin);
    if ((window.location.hash === '#dashboard' || window.location.hash === '#admin') && localStorage.getItem('cleanmaster_admin_auth') === 'true') {
      onSsoLogin();
    }
    return () => window.removeEventListener('cleanmaster-sso-login', onSsoLogin);
  }, [navigate]);

  // Notification References
  const previousBookingsRef = useRef<Booking[]>([]);
  const isFirstLoadRef = useRef(true);

  useEffect(() => {
    window.scrollTo(0, 0);
    trackPageView(document.title || appData.company_info.name_ar);
  }, [location.pathname, settingsVersion]);

  // Load tracking pixels from integration settings
  useEffect(() => {
    loadAndInitPixels();
  }, []);

  // --- GLOBAL NOTIFICATION SYSTEM ---
  useEffect(() => {
    // Check initial notification status safely
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        // Notification permission is requested via user action buttons
      }
    } catch (e) {
      console.warn('Notification API not supported or blocked', e);
    }

    const q = query(collection(db, "bookings"), orderBy("timestamp", "desc"), limit(100));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const fetchedBookings: Booking[] = [];
        snapshot.forEach((doc) => {
            fetchedBookings.push({ ...doc.data() } as Booking);
        });

        // Skip notification on first load
        if (isFirstLoadRef.current) {
            previousBookingsRef.current = fetchedBookings;
            isFirstLoadRef.current = false;
            return;
        }

        const prevBookings = previousBookingsRef.current;
        const userPhone = localStorage.getItem('cleanmaster_user_phone');

        // Check for NEW bookings (Admin Only)
        if (isAdminLoggedIn) {
            if (fetchedBookings.length > prevBookings.length) {
                const newBooking = fetchedBookings[0]; // ordered by desc
                if (newBooking) {
                     const notifBrand = appData.company_info.name_ar || 'البراند';
                     showMessage(`🔔 حجز جديد: ${newBooking.customerName} (${newBooking.phone})`, 'info');
                     
                     // PWA / Service Worker System Notification (supports background / system tray)
                     if ('serviceWorker' in navigator && Notification.permission === 'granted') {
                        navigator.serviceWorker.ready.then(reg => {
                            reg.showNotification(`🔔 حجز جديد - ${notifBrand}`, {
                                body: `العميل: ${newBooking.customerName}\nالهاتف: ${newBooking.phone}\nالتكلفة: ${(newBooking.finalPrice || 0).toLocaleString()} جنيه`,
                                icon: appData.company_info.logoUrl || "https://i.ibb.co/f52dPHc/1000049048.jpg",
                                tag: `booking-${newBooking.bookingId}`
                            });
                        }).catch(() => {
                            new Notification(`🔔 حجز جديد - ${notifBrand}`, {
                                body: `العميل: ${newBooking.customerName}\nالهاتف: ${newBooking.phone}`,
                                icon: appData.company_info.logoUrl || "https://i.ibb.co/f52dPHc/1000049048.jpg"
                            });
                        });
                     } else if (Notification.permission === 'granted') {
                        new Notification(`🔔 حجز جديد - ${notifBrand}`, {
                            body: `العميل: ${newBooking.customerName}\nالهاتف: ${newBooking.phone}`,
                            icon: appData.company_info.logoUrl || "https://i.ibb.co/f52dPHc/1000049048.jpg"
                        });
                     }
                     // Play Sound (Synthesizer tone + MP3 backup)
                     try {
                         const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
                         if (AudioContextClass) {
                             const ctx = new AudioContextClass();
                             const now = ctx.currentTime;
                             const osc = ctx.createOscillator();
                             const gain = ctx.createGain();
                             osc.type = 'sine';
                             osc.frequency.setValueAtTime(587.33, now);
                             osc.frequency.setValueAtTime(880, now + 0.15);
                             gain.gain.setValueAtTime(0.3, now);
                             gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
                             osc.connect(gain);
                             gain.connect(ctx.destination);
                             osc.start(now);
                             osc.stop(now + 0.65);
                         }
                     } catch (e) {}
                     const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
                     audio.play().catch(e => console.log('Audio play failed', e));
                }
            }
        }

        // Check for STATUS UPDATES (Client Only)
        if (userPhone) {
            fetchedBookings.forEach(booking => {
                if (booking.phone === userPhone) {
                    const oldVersion = prevBookings.find(b => b.bookingId === booking.bookingId);
                    if (oldVersion && oldVersion.status !== booking.status) {
                        const statusMap: Record<string, string> = {
                            'confirmed': 'تم تأكيد طلبك ✅',
                            'in-progress': 'فريقنا في الطريق إليك 🚚',
                            'completed': 'تم إكمال الخدمة 🎉',
                            'cancelled': 'تم إلغاء الطلب ❌'
                        };
                        const msg = statusMap[booking.status];
                        if (msg) {
                            showMessage(msg, 'success');
                            if (Notification.permission === 'granted') {
                                new Notification("تحديث حالة الطلب", {
                                    body: `${msg}\nرقم الحجز: ${booking.bookingId}`,
                                    icon: "https://i.ibb.co/f52dPHc/1000049048.jpg"
                                });
                            }
                        }
                    }
                }
            });
        }

        previousBookingsRef.current = fetchedBookings;
    }, (error) => {
        console.warn('Bookings watcher fallback notice:', error?.code || error?.message || error);
    });

    return () => unsubscribe();
  }, [isAdminLoggedIn]); // Re-run if login state changes to enable/disable admin checks

  const removeMessage = useCallback((id: number) => {
    setMessages(prev => prev.filter(m => m.id !== id));
  }, []);
  
  const openBookingModal = useCallback((service: Service | null = null) => {
      setPreselectedService(service);
      setBookingModalOpen(true);
  }, []);

  const closeBookingModal = useCallback(() => {
      setBookingModalOpen(false);
      setPreselectedService(null);
  }, []);

  const openChatBot = useCallback(() => setIsChatBotOpen(true), []);
  const toggleChatBot = useCallback(() => setIsChatBotOpen(prev => !prev), []);

  const loginAdmin = useCallback(() => {
      setIsAdminLoggedIn(true);
      localStorage.setItem('cleanmaster_admin_auth', 'true');
  }, []);

  const logoutAdmin = useCallback(() => {
      setIsAdminLoggedIn(false);
      localStorage.removeItem('cleanmaster_admin_auth');
  }, []);

  const contextValue = useMemo<AppContextType>(() => ({
      showMessage,
      openBookingModal,
      openChatBot,
      toggleChatBot,
      isChatBotOpen,
      services,
      refreshServices: fetchServices,
      settingsVersion,
      triggerSettingsRefresh,
      isAdminLoggedIn,
      loginAdmin,
      logoutAdmin
  }), [
      showMessage,
      openBookingModal,
      openChatBot,
      toggleChatBot,
      isChatBotOpen,
      services,
      fetchServices,
      settingsVersion,
      triggerSettingsRefresh,
      isAdminLoggedIn,
      loginAdmin,
      logoutAdmin
  ]);

  if (!isTenantReady) {
    return (
      <div className="bg-[#020617] text-white min-h-screen flex flex-col items-center justify-center gap-4 px-4" dir="rtl">
        <div className="w-11 h-11 rounded-full border-4 border-emerald-400/25 border-t-emerald-400 animate-spin" />
        <p className="text-sm font-bold text-slate-200">جاري تجهيز المتجر...</p>
      </div>
    );
  }

  return (
    <AppContext.Provider value={contextValue}>
      <div className="bg-[#FCFCF9] text-[#13343B] min-h-screen relative overflow-x-hidden w-full max-w-full">
        {tenantBrand && (
          <div className="bg-[#0f172a] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/30" dir="rtl">
            <div className="flex items-center gap-3">
              {tenantBrand.logoUrl && (
                <img src={tenantBrand.logoUrl} alt={tenantBrand.name} className="w-8 h-8 rounded-lg object-cover border border-emerald-400" />
              )}
              <div>
                <div className="text-sm font-black">{tenantBrand.name}</div>
                {tenantBrand.slogan && <div className="text-[11px] text-emerald-300">{tenantBrand.slogan}</div>}
              </div>
            </div>
            {tenantBrand.phone && (
              <a href={`https://wa.me/${tenantBrand.whatsapp || tenantBrand.phone}`} target="_blank" rel="noreferrer" className="text-xs bg-emerald-500 text-black font-black px-3 py-1 rounded-lg">
                💬 واتساب: {tenantBrand.phone}
              </a>
            )}
          </div>
        )}
        <PwaInstallBanner />
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<HomePage isBookingModalOpen={isBookingModalOpen} closeBookingModal={closeBookingModal} preselectedService={preselectedService} />} />
            <Route path="/b/:slug" element={<HomePage isBookingModalOpen={isBookingModalOpen} closeBookingModal={closeBookingModal} preselectedService={preselectedService} />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/b/:slug/orders" element={<OrdersPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/b/:slug/admin" element={<AdminPage />} />
            <Route path="*" element={<HomePage isBookingModalOpen={isBookingModalOpen} closeBookingModal={closeBookingModal} preselectedService={preselectedService} />} />
          </Routes>
        </main>
        <Footer />
        <ChatBot />
        <AdminFloatingButton />
        <MessageContainer messages={messages} removeMessage={removeMessage} />
      </div>
    </AppContext.Provider>
  );
}

export default App;