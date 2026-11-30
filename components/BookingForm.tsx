
import React, { useState, useEffect, useContext, useRef } from 'react';
import { appData } from '../constants';
import { Service, SelectedService, Photo, Location, Booking } from '../types';
import { AppContext } from '../App';
import LoadingSpinner from './LoadingSpinner';
import { createBooking } from '../api/bookingService';
import { trackInitiateCheckout, trackBookingConfirmed } from '../api/pixelTracker';

interface BookingFormProps {
    preSelectedService: Service | null;
    onClose: () => void;
}

const compressImage = (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.src = URL.createObjectURL(file);
        image.onload = () => {
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 1024;
            const MAX_HEIGHT = 1024;
            let width = image.width;
            let height = image.height;

            if (width > height) {
                if (width > MAX_WIDTH) {
                    height *= MAX_WIDTH / width;
                    width = MAX_WIDTH;
                }
            } else {
                if (height > MAX_HEIGHT) {
                    width *= MAX_HEIGHT / height;
                    height = MAX_HEIGHT;
                }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return reject(new Error('Could not get canvas context'));
            }
            ctx.drawImage(image, 0, 0, width, height);
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve(new File([blob], file.name, { type: 'image/jpeg', lastModified: Date.now() }));
                    } else {
                        reject(new Error('Canvas to Blob failed'));
                    }
                },
                'image/jpeg',
                0.8
            );
        };
        image.onerror = (_event, _source, _lineno, _colno, error) => {
            reject(error || new Error('Image could not be loaded.'));
        };
    });
};


const getUnitLabel = (type?: string) => {
    switch (type) {
        case 'meter': return 'متر مربع';
        case 'hour': return 'ساعة';
        case 'session': return 'جلسة / كشف';
        case 'consultation': return 'معاينة';
        default: return 'عدد';
    }
};

const BookingForm: React.FC<BookingFormProps> = ({ preSelectedService, onClose }) => {
    const appContext = useContext(AppContext);
    void appContext?.settingsVersion;

    const isCashEnabled = appData.config.enableCash !== false;
    const discountPct = Number(appData.config.discount_percentage ?? 10);
    const advancePct = Number(appData.config.advance_payment_percentage ?? 25);
    const visitFee = Number(appData.config.visitFee ?? 0);
    const instapayNumber = appData.config.instapayNumber || appData.company_info.payment_number || appData.company_info.phone;

    const [selectedServices, setSelectedServices] = useState<SelectedService[]>([]);
    const [currentServiceId, setCurrentServiceId] = useState('');
    const [currentQuantity, setCurrentQuantity] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'electronic'>(isCashEnabled ? 'cash' : 'electronic');
    const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
    
    const [customerName, setCustomerName] = useState('');
    const [phone, setPhone] = useState('');
    const [address, setAddress] = useState('');
    const [date, setDate] = useState('');
    const [time, setTime] = useState('');
    const [notes, setNotes] = useState('');
    const [location, setLocation] = useState<Location | null>(null);
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [paymentProof, setPaymentProof] = useState<Photo | null>(null);

    // Success State for Social Media Browsers
    const [submittedBooking, setSubmittedBooking] = useState<Booking | null>(null);

    const photoInputRef = useRef<HTMLInputElement>(null);
    const paymentProofInputRef = useRef<HTMLInputElement>(null);
    const services = appContext?.services || [];

    useEffect(() => {
        if (!isCashEnabled && paymentMethod === 'cash') {
            setPaymentMethod('electronic');
        }
    }, [isCashEnabled, paymentMethod]);

    useEffect(() => {
        if (preSelectedService) {
            setCurrentServiceId(preSelectedService.id);
        }
        const today = new Date().toISOString().split('T')[0];
        setDate(today);
    }, [preSelectedService]);
    
    const currentService = services.find(s => s.id === currentServiceId);

    const handleAddService = () => {
        if (!currentService) {
            appContext?.showMessage('يرجى اختيار خدمة', 'error');
            return;
        }
        if (selectedServices.some(s => s.id === currentServiceId)) {
            appContext?.showMessage('هذه الخدمة مضافة بالفعل', 'error');
            return;
        }

        let quantity = 0;
        if (currentService.type === 'meter') {
            quantity = parseInt(currentQuantity) || 0;
            if (quantity < appData.config.minimum_area) {
                appContext?.showMessage(`الحد الأدنى للمساحة هو ${appData.config.minimum_area} متر`, 'error');
                return;
            }
        } else if (currentService.type === 'consultation') {
            quantity = 1;
        } else {
             quantity = parseInt(currentQuantity) || 1;
             if (quantity < 1) {
                appContext?.showMessage('الحد الأدنى للعدد هو 1', 'error');
                return;
             }
        }

        const newService: SelectedService = {
            ...currentService,
            quantity,
            totalPrice: currentService.price * quantity,
        };
        setSelectedServices(prev => [...prev, newService]);
        setCurrentServiceId('');
        setCurrentQuantity('');
    };
    
    const handleRemoveService = (id: string) => {
        setSelectedServices(prev => prev.filter(s => s.id !== id));
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        appContext?.showMessage('تم نسخ الرقم بنجاح!', 'success');
    };
    
    const servicesSubtotal = selectedServices.reduce((acc, s) => acc + s.totalPrice, 0);
    const basePrice = servicesSubtotal + (selectedServices.length > 0 ? visitFee : 0);
    const discount = paymentMethod === 'electronic' ? basePrice * (discountPct / 100) : 0;
    const finalPrice = basePrice - discount;
    const advancePayment = paymentMethod === 'electronic' ? finalPrice * (advancePct / 100) : 0;

    const uploadFile = async (file: File): Promise<Photo | null> => {
       try {
            const compressedFile = await compressImage(file);
            const formData = new FormData();
            formData.append('image', compressedFile);

            const response = await fetch(`https://api.imgbb.com/1/upload?key=${appData.config.imgbb_api_key}`, {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.success) {
                return {
                    url: result.data.url,
                    thumb: result.data.thumb.url,
                    title: result.data.title,
                    delete_url: result.data.delete_url
                };
            } else {
                console.error("ImgBB API Error:", result.error.message);
                appContext?.showMessage(`فشل رفع الصورة: ${file.name}`, 'error');
                return null;
            }
        } catch (error) {
            console.error("Upload Error:", error);
            appContext?.showMessage(`حدث خطأ أثناء رفع: ${file.name}`, 'error');
            return null;
        }
    };

    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (files && files.length > 0) {
            setLoadingMessage(`جاري رفع ${files.length} صورة...`);
            const uploadPromises = Array.from(files).map((file: File) => uploadFile(file));
            try {
                const uploadedPhotos = await Promise.all(uploadPromises);
                const successfulUploads = uploadedPhotos.filter((p): p is Photo => p !== null);
                if (successfulUploads.length > 0) {
                   appContext?.showMessage(`تم رفع ${successfulUploads.length} صورة بنجاح`, 'success');
                   setPhotos(prev => [...prev, ...successfulUploads]);
                }
            } catch (error) {
                console.error("Error uploading photos in parallel", error);
                appContext?.showMessage('فشل رفع بعض الصور', 'error');
            } finally {
                setLoadingMessage(null);
            }
        }
    };

    const handlePaymentProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setLoadingMessage('جاري رفع إثبات الدفع...');
            const uploadedProof = await uploadFile(file);
            if (uploadedProof) {
                appContext?.showMessage('تم رفع إثبات الدفع', 'success');
                setPaymentProof(uploadedProof);
            }
            setLoadingMessage(null);
        }
    };

    const handleLocationShare = () => {
        if (!navigator.geolocation) {
            appContext?.showMessage('المتصفح لا يدعم تحديد الموقع', 'error');
            return;
        }
        setLoadingMessage('جاري تحديد الموقع...');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude, accuracy } = position.coords;
                setLocation({ latitude, longitude, accuracy, url: `https://maps.google.com/?q=${latitude},${longitude}` });
                appContext?.showMessage('تم تحديد الموقع بنجاح', 'success');
                setLoadingMessage(null);
            },
            () => {
                appContext?.showMessage('فشل تحديد الموقع', 'error');
                setLoadingMessage(null);
            }
        );
    };

    const buildWhatsAppMessage = (booking: Booking) => {
        let msg = `✅ *تم تأكيد الحجز بنجاح!* - (عبر الموقع)\n\n`;
        msg += `🧾 *فاتورة تفصيلية*\n`;
        msg += `------------------------\n`;
        msg += `*رقم الحجز:* #${booking.bookingId}\n`;
        msg += `*العميل:* ${booking.customerName}\n`;
        msg += `*الهاتف:* ${booking.phone}\n`;
        msg += `------------------------\n`;
        msg += `*تفاصيل الخدمات:*\n`;

        booking.services.forEach(service => {
            const unitLabel = getUnitLabel(service.type);
            msg += `🔹 *${service.name_ar}*\n`;
            msg += `   الكمية: ${service.quantity} ${unitLabel} × ${service.price} ج = ${(service.totalPrice || 0).toLocaleString()} جنيه\n`;
        });
        
        if (visitFee > 0) {
            msg += `🚗 *رسوم الزيارة والمعاينة:* ${visitFee.toLocaleString()} جنيه\n`;
        }
        msg += `------------------------\n`;
        msg += `💰 *الحساب النهائي:*\n`;
        msg += `*الإجمالي:* ${(booking.basePrice || 0).toLocaleString()} جنيه\n`;
        
        if (booking.paymentMethod === 'electronic') {
            const remainingBalance = (booking.finalPrice || 0) - (booking.advancePayment || 0);
            if ((booking.discountAmount || 0) > 0) {
                msg += `*خصم الدفع الإلكتروني (${discountPct}%):* -${(booking.discountAmount || 0).toLocaleString()} جنيه\n`;
            }
            msg += `*الصافي للدفع:* ${(booking.finalPrice || 0).toLocaleString()} جنيه\n`;
            msg += `*قيمة العربون (${advancePct}%):* ${(booking.advancePayment || 0).toLocaleString()} جنيه\n`;
            msg += `*المتبقي (عند التنفيذ):* ${remainingBalance.toLocaleString()} جنيه\n`;
        } else {
            msg += `*المطلوب للدفع:* ${(booking.finalPrice || 0).toLocaleString()} جنيه\n`;
        }

        msg += `------------------------\n`;
        if (booking.address) msg += `📍 *العنوان:* ${booking.address}\n`;
        msg += `📅 *الموعد:* ${booking.date} | ${booking.time}\n`;
        if (booking.notes) msg += `📝 *ملاحظات:* ${booking.notes}\n`;
        if (booking.location) msg += `🗺️ *الموقع:* ${booking.location.url}\n`;
        
        if (booking.photos.length > 0) {
            msg += `📷 *صور المكان:* تم الرفع\n`;
            // Optional: You can append URLs here if needed, but usually kept short
        }
        if (booking.paymentProof) msg += `🧾 *إثبات الدفع:* ${booking.paymentProof.url}\n`;
        
        return msg;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        // Validation
        if (selectedServices.length === 0) {
            appContext?.showMessage('اختر خدمة واحدة على الأقل', 'error'); return;
        }
        if (!customerName || !phone || !address || !date || !time) {
            appContext?.showMessage('يرجى ملء جميع الحقول المطلوبة (*)', 'error'); return;
        }
        if (paymentMethod === 'electronic' && !paymentProof) {
            appContext?.showMessage('يرجى رفع إثبات الدفع', 'error'); return;
        }
        
        setLoadingMessage('جاري تسجيل الحجز...');
        
        // Save user phone for notifications
        if (phone) {
            localStorage.setItem('cleanmaster_user_phone', phone);
        }

        const bookingData = {
            services: selectedServices,
            basePrice, finalPrice, discountAmount: discount, advancePayment,
            paymentMethod, customerName, phone, address, date, time, notes,
            location, photos, paymentProof,
        };
        
        try {
            const newBooking = await createBooking(bookingData);
            setSubmittedBooking(newBooking);
            trackBookingConfirmed(newBooking);
            appContext?.showMessage('تم الحجز بنجاح! يرجى إرسال التفاصيل.', 'success');
        } catch (error) {
            console.error("Booking submission failed:", error);
            appContext?.showMessage('فشل حفظ الحجز. الرجاء المحاولة مرة أخرى.', 'error');
        } finally {
            setLoadingMessage(null);
        }
    };

    // --- Success View (For Social Media Browsers Compatibility) ---
    if (submittedBooking) {
        const whatsappMsg = buildWhatsAppMessage(submittedBooking);
        const whatsappUrl = `https://wa.me/${appData.config.whatsapp_number}?text=${encodeURIComponent(whatsappMsg)}`;

        return (
            <div className="flex flex-col items-center justify-center py-8 text-center animate-fadeInUp">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6 shadow-sm">
                    <i className="fas fa-check text-4xl text-green-600"></i>
                </div>
                <h2 className="text-2xl font-bold text-[#13343B] mb-2">تم تسجيل طلبك بنجاح! 🎉</h2>
                <p className="text-[#626C71] mb-8 max-w-sm">
                    رقم الحجز: <span className="font-bold text-[#21808D]">#{submittedBooking.bookingId}</span><br/>
                    لضمان تأكيد الموعد، يرجى إرسال الفاتورة عبر واتساب الآن.
                </p>
                
                <a 
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full bg-[#25D366] text-white font-bold py-4 rounded-xl shadow-lg hover:bg-[#20b85c] transition-transform transform hover:-translate-y-1 flex items-center justify-center gap-3 text-lg"
                >
                    <i className="fab fa-whatsapp text-2xl"></i>
                    إرسال الفاتورة عبر واتساب
                </a>
                
                <button 
                    onClick={onClose}
                    className="mt-4 text-gray-500 hover:text-gray-700 text-sm underline"
                >
                    إغلاق والعودة للرئيسية
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl mx-auto text-right">
            {loadingMessage && <LoadingSpinner message={loadingMessage} />}
            
            {/* Header & Steps */}
            <div className="text-center pb-2 border-b border-gray-100">
                <div className="inline-flex items-center gap-2 bg-[#21808D]/10 text-[#21808D] px-3.5 py-1 rounded-full text-xs font-bold mb-2">
                    <i className="fas fa-calendar-check"></i> نموذج الحجز الإلكتروني المعتمد
                </div>
                <h2 className="text-2xl md:text-3xl font-black text-[#13343B]">احجز خدمتك مع {appData.company_info.name_ar} ✨</h2>
                <p className="text-xs md:text-sm text-[#626C71] mt-1">
                    حدد الخدمات وسنقوم بتأكيد الموعد وإرسال الفريق المتخصص مع أحدث التجهيزات
                </p>

                {/* Steps Bar */}
                <div className="grid grid-cols-3 gap-2 mt-4 text-xs font-bold text-center">
                    <div className="bg-[#21808D]/10 text-[#21808D] p-2 rounded-xl border border-[#21808D]/20">
                        1. الخدمات 🛠️
                    </div>
                    <div className="bg-[#21808D]/10 text-[#21808D] p-2 rounded-xl border border-[#21808D]/20">
                        2. الدفع والخصم 💳
                    </div>
                    <div className="bg-[#21808D]/10 text-[#21808D] p-2 rounded-xl border border-[#21808D]/20">
                        3. الموعد والتأكيد 📍
                    </div>
                </div>
            </div>
            
            {/* Step 1: Service Selection */}
            <div className="p-4 md:p-5 bg-gradient-to-br from-[#F4FBFB] to-white rounded-2xl border border-[#21808D]/20 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base text-[#13343B] flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-[#21808D] text-white flex items-center justify-center text-xs">1</span>
                        الخدمات المختارة
                    </h3>
                    <span className="text-xs text-[#21808D] font-bold">
                        {selectedServices.length} خدمة مضافة
                    </span>
                </div>

                {selectedServices.length > 0 && (
                    <div className="space-y-2">
                        {selectedServices.map(s => (
                            <div key={s.id} className="flex justify-between items-center bg-white p-3 rounded-xl border border-gray-100 shadow-xs">
                                <div>
                                    <span className="font-bold text-sm text-[#13343B]">{s.name_ar}</span>
                                    <div className="text-xs text-gray-500">
                                        الكمية: {s.quantity} {getUnitLabel(s.type)}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                   <span className="font-black text-sm text-[#21808D]">{(s.totalPrice || 0).toLocaleString()} جنيه</span>
                                   <button 
                                       type="button" 
                                       onClick={() => handleRemoveService(s.id)} 
                                       className="w-7 h-7 bg-red-50 text-red-500 hover:bg-red-500 hover:text-white rounded-lg text-sm flex items-center justify-center transition-colors"
                                       title="حذف الخدمة"
                                   >
                                       &times;
                                   </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <div className="bg-white p-3.5 rounded-xl border border-gray-200/80 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-6">
                            <label className="block text-xs font-bold text-[#13343B] mb-1">اختر خدمة لإضافتها *</label>
                            <select 
                                value={currentServiceId} 
                                onChange={e => setCurrentServiceId(e.target.value)} 
                                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition"
                            >
                                <option value="">-- اضغط للاختيار من القائمة --</option>
                                {services.map(s => (
                                    <option key={s.id} value={s.id}>
                                        {s.name_ar} ({s.type === 'consultation' ? 'معاينة' : s.type === 'meter' ? `${s.price} ج/م` : s.type === 'hour' ? `${s.price} ج/ساعة` : s.type === 'session' ? `${s.price} ج/جلسة` : `${s.price} ج`})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {currentService && currentService.type !== 'consultation' && (
                            <div className="md:col-span-3">
                                <label className="block text-xs font-bold text-[#13343B] mb-1">
                                    {getUnitLabel(currentService.type)} *
                                </label>
                                <input 
                                    type="number" 
                                    value={currentQuantity} 
                                    onChange={e => setCurrentQuantity(e.target.value)} 
                                    min="1" 
                                    placeholder={getUnitLabel(currentService.type)}
                                    className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition" 
                                />
                            </div>
                        )}

                        <div className={currentService && currentService.type !== 'consultation' ? 'md:col-span-3' : 'md:col-span-6'}>
                            <button 
                                type="button" 
                                onClick={handleAddService} 
                                className="w-full py-2.5 px-4 bg-[#21808D] text-white rounded-xl font-bold text-sm hover:bg-[#1D7480] transition-colors shadow-sm flex items-center justify-center gap-1.5"
                            >
                                <i className="fas fa-plus"></i> إضافة للحجز
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Step 2: Payment Method & Discount Rules */}
            <div className="p-4 md:p-5 rounded-2xl border border-gray-200 bg-white space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base text-[#13343B] flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-[#21808D] text-white flex items-center justify-center text-xs">2</span>
                        طريقة السداد والعروض
                    </h3>
                    {discountPct > 0 && (
                        <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                            <i className="fas fa-tag"></i> خصم {discountPct}% فوري
                        </span>
                    )}
                </div>

                <div className={`grid grid-cols-1 ${isCashEnabled ? 'sm:grid-cols-2' : ''} gap-3`}>
                    <label 
                        onClick={() => setPaymentMethod('electronic')}
                        className={`p-4 border-2 rounded-2xl cursor-pointer transition-all relative ${
                            paymentMethod === 'electronic' 
                            ? 'border-[#21808D] bg-[#F0F9FA] shadow-md' 
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <span className="font-black text-sm text-[#13343B] block mb-1">
                                    دفع إلكتروني ({advancePct > 0 ? `عربون ${advancePct}%` : 'كامل'}) 🌟
                                </span>
                                <span className="text-xs text-emerald-700 font-bold block">
                                    {discountPct > 0 ? `احصل على خصم ${discountPct}% من إجمالي الفاتورة` : 'تحويل مؤكد وسريع عبر إنستاباي أو المحفظة'}
                                </span>
                            </div>
                            <input 
                                type="radio" 
                                name="paymentMethod" 
                                value="electronic" 
                                checked={paymentMethod === 'electronic'} 
                                onChange={() => setPaymentMethod('electronic')} 
                                className="mt-1 accent-[#21808D]" 
                            />
                        </div>
                    </label>

                    {isCashEnabled && (
                        <label 
                            onClick={() => setPaymentMethod('cash')}
                            className={`p-4 border-2 rounded-2xl cursor-pointer transition-all ${
                                paymentMethod === 'cash' 
                                ? 'border-[#21808D] bg-[#F0F9FA] shadow-md' 
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                        >
                            <div className="flex items-start justify-between">
                                <div>
                                    <span className="font-black text-sm text-[#13343B] block mb-1">
                                        دفع نقدي (كاش بالكامل) 💵
                                    </span>
                                    <span className="text-xs text-gray-500 block">
                                        السداد نقداً لفريق العمل بعد المعاينة والإنجاز
                                    </span>
                                </div>
                                <input 
                                    type="radio" 
                                    name="paymentMethod" 
                                    value="cash" 
                                    checked={paymentMethod === 'cash'} 
                                    onChange={() => setPaymentMethod('cash')} 
                                    className="mt-1 accent-[#21808D]" 
                                />
                            </div>
                        </label>
                    )}
                </div>
                
                {/* Electronic Payment Details Card */}
                {paymentMethod === 'electronic' && (
                    <div className="bg-gradient-to-r from-amber-50/70 to-emerald-50/70 p-4 rounded-2xl border border-emerald-200 mt-2 space-y-3">
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                            <div>
                                <span className="text-xs font-bold text-gray-700 block">
                                    رقم التحويل (إنستاباي InstaPay / محفظة إلكترونية):
                                </span>
                                <span className="font-mono text-lg font-black text-[#21808D] tracking-wider">
                                    {instapayNumber}
                                </span>
                            </div>
                            <button 
                                type="button" 
                                onClick={() => copyToClipboard(instapayNumber)} 
                                className="w-full sm:w-auto bg-[#21808D] text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-[#1D7480] transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                            >
                                <i className="fas fa-copy"></i> نسخ الرقم
                            </button>
                        </div>
                        <p className="text-[11px] text-gray-600">
                            * لتحصل على خصم {discountPct}%، يرجى تحويل قيمة العربون ({advancePct}%) وإرفاق صورة الإشعار بالأسفل لتوثيق وتأكيد الموعد فوراً.
                        </p>
                    </div>
                )}

                {/* Calculation Summary Card */}
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200/80 space-y-2 text-xs md:text-sm">
                    <div className="flex justify-between text-gray-600">
                        <span>تكلفة الخدمات:</span> 
                        <span className="font-semibold">{(servicesSubtotal || 0).toLocaleString()} جنيه</span>
                    </div>

                    {visitFee > 0 && selectedServices.length > 0 && (
                        <div className="flex justify-between text-gray-600">
                            <span>رسوم الزيارة والمعاينة:</span>
                            <span className="font-semibold">{visitFee.toLocaleString()} جنيه</span>
                        </div>
                    )}

                    {paymentMethod === 'electronic' && discount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-bold bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                            <span>خصم الدفع الإلكتروني ({discountPct}%):</span> 
                            <span>-{(discount || 0).toLocaleString()} جنيه</span>
                        </div>
                    )}

                    <div className="flex justify-between font-black text-base md:text-lg border-t border-gray-200 pt-2 text-[#13343B]">
                        <span>المبلغ الإجمالي النهائي:</span> 
                        <span className="text-[#21808D]">{(finalPrice || 0).toLocaleString()} جنيه</span>
                    </div>

                    {paymentMethod === 'electronic' && (
                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-dashed border-gray-200">
                            <div className="bg-white p-2 rounded-xl border border-orange-200 text-orange-800">
                                <span className="text-[11px] block">العربون المطلوب ({advancePct}%):</span>
                                <span className="font-black text-sm">{(advancePayment || 0).toLocaleString()} ج</span>
                            </div>
                            <div className="bg-white p-2 rounded-xl border border-gray-200 text-gray-800">
                                <span className="text-[11px] block">المتبقي عند التنفيذ:</span>
                                <span className="font-black text-sm">{((finalPrice || 0) - (advancePayment || 0)).toLocaleString()} ج</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Step 3: Customer Information */}
            <div className="p-4 md:p-5 rounded-2xl border border-gray-200 bg-white space-y-4 shadow-xs">
                <h3 className="font-bold text-base text-[#13343B] flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#21808D] text-white flex items-center justify-center text-xs">3</span>
                    بيانات التواصل وموقع الخدمة
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                        <label className="block text-xs font-bold text-[#13343B] mb-1">الاسم بالكامل *</label>
                        <input 
                            type="text" 
                            value={customerName} 
                            onChange={e => setCustomerName(e.target.value)} 
                            placeholder="مثال: أحمد محمد"
                            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition" 
                            required 
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-[#13343B] mb-1">رقم الهاتف (واتساب) *</label>
                        <input 
                            type="tel" 
                            value={phone} 
                            onChange={e => setPhone(e.target.value)} 
                            placeholder="010XXXXXXXX"
                            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition" 
                            required 
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-[#13343B] mb-1">العنوان بالتفصيل *</label>
                        <textarea 
                            value={address} 
                            onChange={e => setAddress(e.target.value)} 
                            rows={2} 
                            placeholder="المنطقة، الشارع، رقم العمارة، الشقة أو الفيلا..."
                            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition" 
                            required
                        ></textarea>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#13343B] mb-1">التاريخ المطلوب *</label>
                        <input 
                            type="date" 
                            value={date} 
                            onChange={e => setDate(e.target.value)} 
                            min={new Date().toISOString().split('T')[0]} 
                            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition" 
                            required 
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-[#13343B] mb-1">الوقت المفضل *</label>
                        <select 
                            value={time} 
                            onChange={e => setTime(e.target.value)} 
                            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition" 
                            required
                        >
                            <option value="">-- حدد الميعاد المناسب --</option>
                            {['08:00 صباحاً', '09:00 صباحاً', '10:00 صباحاً', '11:00 صباحاً', '12:00 ظهراً', '01:00 ظهراً', '02:00 عصراً', '03:00 عصراً', '04:00 عصراً', '05:00 مساءً', '06:00 مساءً', '07:00 مساءً', '08:00 مساءً'].map(t => (
                                <option key={t} value={t}>{t}</option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-2">
                        <button 
                            type="button" 
                            onClick={handleLocationShare} 
                            className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold border-2 transition-all flex items-center justify-center gap-2 ${
                                location 
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-800' 
                                : 'border-dashed border-gray-300 bg-gray-50 text-gray-700 hover:border-[#21808D]'
                            }`}
                        >
                            <i className="fas fa-map-marker-alt text-base text-[#21808D]"></i>
                            {location ? '✓ تم تحديد الموقع الجغرافي عبر GPS بنجاح' : 'مشاركة موقعك الحالي تلقائياً عبر GPS (اختياري)'}
                        </button>
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-[#13343B] mb-1">ملاحظات أو طلبات خاصة (اختياري)</label>
                        <textarea 
                            value={notes} 
                            onChange={e => setNotes(e.target.value)} 
                            rows={2} 
                            placeholder="أي تفاصيل ترغب في إبلاغ الفريق بها قبل الوصول..."
                            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:bg-white focus:border-[#21808D] outline-none transition"
                        ></textarea>
                    </div>
                </div>
                
                {/* Uploads */}
                <div className="space-y-3 pt-2">
                    {paymentMethod === 'electronic' && (
                        <div>
                            <label className="block text-xs font-bold text-[#21808D] mb-1">
                                صورة إيصال التحويل / السداد (مطلوب للدفع الإلكتروني) *
                            </label>
                            <div 
                                onClick={() => paymentProofInputRef.current?.click()} 
                                className="p-4 border-2 border-dashed border-emerald-300 rounded-2xl text-center cursor-pointer hover:bg-emerald-50/40 transition-colors"
                            >
                                {paymentProof ? (
                                    <div className="flex items-center justify-center gap-3">
                                        <img src={paymentProof.thumb} alt="proof" className="h-16 w-16 object-cover rounded-xl border border-emerald-300 shadow-xs" />
                                        <span className="text-xs text-emerald-800 font-bold">تم رفع الإيصال بنجاح ✓ (اضغط للتغيير)</span>
                                    </div>
                                ) : (
                                    <div className="text-gray-500 text-xs">
                                        <i className="fas fa-cloud-upload-alt text-2xl mb-1 text-[#21808D] block"></i>
                                        <span>اضغط هنا لرفع سكرين شوت تحويل إنستاباي / المحفظة</span>
                                    </div>
                                )}
                            </div>
                            <input type="file" ref={paymentProofInputRef} onChange={handlePaymentProofUpload} accept="image/*" className="hidden" />
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-bold text-[#13343B] mb-1">
                            صور توضيحية للطلب أو المعاينة (اختياري)
                        </label>
                        <div 
                            onClick={() => photoInputRef.current?.click()} 
                            className="p-3 border-2 border-dashed border-gray-300 rounded-2xl text-center cursor-pointer hover:bg-gray-50 transition-colors"
                        >
                            <span className="text-xs text-gray-500">
                                <i className="fas fa-camera text-base mr-1 text-[#21808D]"></i>
                                اضغط لرفع صور توضيحية لتجهيز طلبك بدقة
                            </span>
                        </div>
                        <input type="file" ref={photoInputRef} onChange={handlePhotoUpload} accept="image/*" multiple className="hidden" />
                        {photos.length > 0 && (
                            <div className="flex gap-2 mt-2 flex-wrap">
                                {photos.map(p => (
                                    <img key={p.thumb} src={p.thumb} alt="place" className="h-14 w-14 object-cover rounded-xl border border-gray-200 shadow-xs" />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Submit Button */}
            <button 
                type="submit" 
                className="w-full py-4 bg-gradient-to-r from-[#21808D] to-[#1D7480] text-white font-black text-base md:text-lg rounded-2xl hover:from-[#1D7480] hover:to-[#175C66] transition-all shadow-lg hover:shadow-xl transform active:scale-98 flex items-center justify-center gap-2"
            >
                <i className="fas fa-check-circle text-xl"></i>
                <span>تأكيد الحجز ومتابعة الفاتورة 🚀</span>
            </button>
        </form>
    );
};

export default BookingForm;
