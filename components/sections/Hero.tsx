import React, { useState, useContext, useEffect } from 'react';
import { AppContext } from '../../App';
import { appData, DEFAULT_HERO_SECTORS } from '../../constants';
import { HeroSector } from '../../types';

const Hero: React.FC = () => {
    const appContext = useContext(AppContext);
    void appContext?.settingsVersion;

    const sectorsList: HeroSector[] = (appData.heroSectors && appData.heroSectors.length > 0)
        ? appData.heroSectors
        : DEFAULT_HERO_SECTORS;

    const [selectedSectorId, setSelectedSectorId] = useState<string>(sectorsList[0]?.id || 'homes');

    useEffect(() => {
        if (!sectorsList.some(s => s.id === selectedSectorId) && sectorsList[0]) {
            setSelectedSectorId(sectorsList[0].id);
        }
    }, [sectorsList, selectedSectorId]);

    const sector = sectorsList.find(s => s.id === selectedSectorId) || sectorsList[0];

    const handleScrollToServices = () => {
        const element = document.getElementById('services');
        if (element) {
            const headerOffset = 80;
            const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
            const offsetPosition = elementPosition - headerOffset;

            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
        }
    };

    const brandName = appData.company_info.name_ar || 'كلين ماستر';
    const slogan = appData.company_info.slogan || appData.company_info.description_ar;
    const watermark = (appData.company_info.name_en || appData.company_info.name_ar || 'CLEAN MASTER').toUpperCase();
    const discountPct = Number(appData.config.discount_percentage ?? 10);
    const advancePct = Number(appData.config.advance_payment_percentage ?? 25);

    const whatsappDirectMsg = `مرحباً ${brandName}، أود الاستفسار والحجز لقطاع: *${sector.title}*`;
    const waDigits = String(appData.config.whatsapp_number || appData.company_info.whatsapp || appData.company_info.phone || '').replace(/[^0-9]/g, '');
    const waNormalized = waDigits.startsWith('0') ? `2${waDigits}` : waDigits;
    const whatsappUrl = `https://wa.me/${waNormalized}?text=${encodeURIComponent(whatsappDirectMsg)}`;

    return (
        <section id="home" className="relative min-h-[92vh] flex items-center justify-center overflow-hidden pt-[85px] pb-16 bg-[#F8FAFB]">
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
                <img
                    src={sector.bgImage}
                    alt={brandName}
                    className="w-full h-full object-cover object-center filter brightness-[0.92] scale-105 transition-all duration-1000 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#FCFCF9]/92 via-[#FCFCF9]/80 to-[#F8FAFB] backdrop-blur-[4px]"></div>
                <div className="absolute top-10 left-10 w-72 h-72 bg-[#21808D]/20 rounded-full blur-[90px] animate-pulse"></div>
                <div className="absolute bottom-10 right-10 w-96 h-96 bg-[#22C55E]/15 rounded-full blur-[110px] animate-pulse delay-300"></div>
                <div className="bubble absolute w-6 h-6 bg-white/70 rounded-full bottom-10 left-[12%] shadow-sm backdrop-blur-sm animate-bubble"></div>
                <div className="bubble absolute w-10 h-10 bg-white/50 rounded-full bottom-0 left-[30%] shadow-sm backdrop-blur-sm animate-bubble-delayed"></div>
                <div className="bubble absolute w-5 h-5 bg-white/60 rounded-full bottom-16 left-[80%] shadow-sm backdrop-blur-sm animate-bubble-slow"></div>
            </div>

            <div className="container mx-auto px-4 z-10 relative">
                <div className="max-w-5xl mx-auto rounded-3xl p-6 sm:p-10 md:p-12 text-center border border-white/80 shadow-[0_20px_60px_rgba(33,128,141,0.12)] bg-white/85 backdrop-blur-xl relative overflow-hidden">
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-[10vw] md:text-[7rem] font-black text-[#21808D]/[0.04] whitespace-nowrap z-0 select-none pointer-events-none uppercase tracking-widest font-sans">
                        {watermark}
                    </div>

                    <div className="relative z-10">
                        <div className="inline-flex items-center gap-2 bg-[#21808D]/10 text-[#21808D] px-4 py-1.5 rounded-full text-xs md:text-sm font-black mb-5 border border-[#21808D]/20 shadow-xs backdrop-blur-md">
                            <i className="fas fa-certificate text-amber-500 text-sm"></i>
                            <span>{brandName} • خدمات معتمدة بأعلى معايير الجودة</span>
                        </div>

                        <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-[#13343B] pb-3 leading-tight">
                            {brandName} <br />
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#21808D] via-[#26A69A] to-[#124C53] relative inline-block">
                                خدمة احترافية تثق بها ✨
                                <svg className="absolute w-full h-3 -bottom-1 left-0 text-[#FFD700] opacity-75" viewBox="0 0 200 9" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M2.00025 6.99992C18.5002 2.49992 48.5002 2.49992 48.5002 2.49992C92.0002 -1.00008 133 6.99992 198 6.99992" stroke="currentColor" strokeWidth="3"></path>
                                </svg>
                            </span>
                        </h1>

                        <p className="text-base sm:text-lg md:text-xl font-bold text-[#626C71] mt-2 mb-6 max-w-2xl mx-auto leading-relaxed">
                            {slogan}
                        </p>

                        {discountPct > 0 && (
                            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500/15 via-teal-500/15 to-emerald-500/15 border border-emerald-500/30 text-emerald-900 px-4 py-2 rounded-2xl text-xs md:text-sm font-black mb-8 shadow-xs">
                                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs animate-pulse">%</span>
                                <span>
                                    خصم {discountPct}% فوري عند سداد {advancePct > 0 ? `عربون ${advancePct}%` : 'قيمة الحجز'} إلكترونياً!
                                </span>
                            </div>
                        )}

                        <div className="mb-8">
                            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
                                اختر القطاع لعرض التفاصيل المخصصة:
                            </div>
                            <div className={`grid grid-cols-1 sm:grid-cols-${Math.min(3, Math.max(1, sectorsList.length))} gap-3 max-w-3xl mx-auto p-1.5 bg-gray-100/90 rounded-2xl border border-gray-200/80 backdrop-blur-sm`}>
                                {sectorsList.map((s) => {
                                    const isActive = sector.id === s.id;
                                    return (
                                        <button
                                            key={s.id}
                                            onClick={() => setSelectedSectorId(s.id)}
                                            className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl font-black text-sm md:text-base transition-all duration-300 transform ${
                                                isActive
                                                ? 'bg-gradient-to-r from-[#21808D] to-[#1D7480] text-white shadow-lg scale-102 ring-2 ring-[#21808D]/30'
                                                : 'text-[#626C71] hover:text-[#13343B] hover:bg-white/70'
                                            }`}
                                        >
                                            <i className={`${s.icon || 'fas fa-star'} text-lg ${isActive ? 'text-white' : 'text-[#21808D]'}`}></i>
                                            <span>{s.badge || s.title}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="bg-white/90 border border-[#21808D]/25 rounded-2xl p-5 md:p-6 mb-8 text-right shadow-sm max-w-3xl mx-auto transition-all animate-fadeInUp">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-xl bg-[#21808D]/15 text-[#21808D] flex items-center justify-center text-sm font-bold">
                                            <i className={sector.icon || 'fas fa-star'}></i>
                                        </div>
                                        <h3 className="text-lg md:text-xl font-black text-[#13343B]">
                                            {sector.title}
                                        </h3>
                                    </div>
                                    <p className="text-xs md:text-sm text-[#626C71] mt-1">
                                        {sector.subtitle}
                                    </p>
                                </div>
                                <div className="sm:text-left flex sm:flex-col justify-between items-center sm:items-end">
                                    {sector.stats && (
                                        <span className="text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold border border-emerald-200">
                                            {sector.stats}
                                        </span>
                                    )}
                                    {sector.highlightPrice && (
                                        <span className="text-xs font-black text-[#21808D] mt-1">
                                            {sector.highlightPrice}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {sector.features && sector.features.length > 0 && (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3">
                                    {sector.features.map((feat, i) => (
                                        <div key={i} className="flex items-center gap-2 text-xs font-bold text-[#475569] bg-gray-50 p-2 rounded-xl border border-gray-100">
                                            <span className="text-emerald-600 font-black">✓</span>
                                            <span className="truncate">{feat}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                            <button
                                onClick={() => appContext?.openChatBot()}
                                className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-[#21808D] via-[#26A69A] to-[#1D7480] text-white rounded-2xl font-black text-base md:text-lg shadow-[0_10px_25px_rgba(33,128,141,0.35)] hover:shadow-[0_15px_35px_rgba(33,128,141,0.45)] transition-all duration-300 transform hover:-translate-y-1 active:scale-98 flex items-center justify-center gap-2.5"
                            >
                                <i className="fas fa-robot text-xl animate-bounce-slow"></i>
                                <span>احجز بذكاء (شات بوت) 🤖</span>
                            </button>

                            <button
                                onClick={handleScrollToServices}
                                className="w-full sm:w-auto px-7 py-4 bg-white text-[#13343B] border-2 border-gray-200 rounded-2xl font-black text-base md:text-lg shadow-xs hover:border-[#21808D] hover:text-[#21808D] hover:shadow-md transition-all duration-300 flex items-center justify-center gap-2 active:scale-98"
                            >
                                <i className="fas fa-th-list text-[#21808D]"></i>
                                <span>تصفح قائمة الخدمات</span>
                            </button>

                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full sm:w-auto px-6 py-4 bg-[#25D366] text-white rounded-2xl font-black text-base md:text-lg shadow-sm hover:bg-[#20ba5d] hover:shadow-md transition-all duration-300 flex items-center justify-center gap-2 active:scale-98"
                            >
                                <i className="fab fa-whatsapp text-2xl"></i>
                                <span>واتساب مباشر</span>
                            </a>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto mt-6 text-center">
                    <div className="bg-white/80 backdrop-blur-md p-3 rounded-2xl border border-white/60 shadow-xs flex items-center justify-center gap-2">
                        <i className="fas fa-shield-alt text-[#21808D] text-lg"></i>
                        <span className="text-xs font-bold text-[#13343B]">ضمان الجودة 100%</span>
                    </div>
                    <div className="bg-white/80 backdrop-blur-md p-3 rounded-2xl border border-white/60 shadow-xs flex items-center justify-center gap-2">
                        <i className="fas fa-clock text-[#21808D] text-lg"></i>
                        <span className="text-xs font-bold text-[#13343B]">التزام تام بالمواعيد</span>
                    </div>
                    <div className="bg-white/80 backdrop-blur-md p-3 rounded-2xl border border-white/60 shadow-xs flex items-center justify-center gap-2">
                        <i className="fas fa-headset text-[#21808D] text-lg"></i>
                        <span className="text-xs font-bold text-[#13343B]">خدمة عملاء متواصلة</span>
                    </div>
                    <div className="bg-white/80 backdrop-blur-md p-3 rounded-2xl border border-white/60 shadow-xs flex items-center justify-center gap-2">
                        <i className="fas fa-percent text-emerald-600 text-lg"></i>
                        <span className="text-xs font-bold text-[#13343B]">خصم {discountPct}% للدفع الإلكتروني</span>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Hero;
