import React, { useState, useRef, useContext } from 'react';
import { appData } from '../../constants';
import { Service } from '../../types';
import BeforeAfterSlider from '../BeforeAfterSlider';
import { AppContext } from '../../App';
import LoadingSpinner from '../LoadingSpinner';

interface ServiceCardProps {
    service: Service;
    onBookClick: (service: Service) => void;
    onDetailsClick: (service: Service) => void;
}

const formatServicePrice = (service: Service) => {
    if (service.type === 'consultation') return 'حسب المعاينة';
    if (service.type === 'meter') return `${service.price} ج/م`;
    if (service.type === 'hour') return `${service.price} ج/ساعة`;
    if (service.type === 'session') return `${service.price} ج/جلسة`;
    return `${service.price} ج`;
};

const ServiceCard: React.FC<ServiceCardProps> = ({ service, onBookClick, onDetailsClick }) => {
    const priceDisplay = formatServicePrice(service);
    const discountPct = Number(appData.config.discount_percentage ?? 10);
    const advancePct = Number(appData.config.advance_payment_percentage ?? 25);

    const getCategoryBadge = () => {
        const matchedCat = appData.categories?.find(c => c.id === service.category || c.name === service.category);
        if (matchedCat) return { label: matchedCat.name, color: 'bg-sky-50 text-sky-700 border-sky-200' };
        if (service.id.includes('mosque')) return { label: 'مساجد وصروح 🕌', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
        if (service.id.includes('office') || service.id.includes('building')) return { label: 'شركات ومكاتب 🏢', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
        if (service.category === 'home_cleaning') return { label: 'منازل وفلل 🏠', color: 'bg-sky-50 text-sky-700 border-sky-200' };
        if (service.category === 'furniture') return { label: 'مفروشات وصالونات 🛋️', color: 'bg-amber-50 text-amber-700 border-amber-200' };
        if (service.category === 'carpets_curtains') return { label: 'سجاد وموكيت 🧶', color: 'bg-teal-50 text-teal-700 border-teal-200' };
        if (service.category === 'finishing') return { label: 'تشطيبات ودهان 🧱', color: 'bg-purple-50 text-purple-700 border-purple-200' };
        return { label: service.category || 'خدمة متميزة ✨', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' };
    };

    const categoryBadge = getCategoryBadge();

    return (
        <div
            className="group bg-white rounded-3xl p-5 md:p-6 shadow-[0_10px_30px_rgba(0,0,0,0.04)] border border-gray-100 hover:border-[#21808D]/40 transition-all duration-500 relative overflow-hidden hover:-translate-y-2 hover:shadow-[0_20px_45px_rgba(33,128,141,0.18)] flex flex-col justify-between h-full"
        >
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#21808D] via-[#4DD0E1] to-[#22C55E] opacity-70 group-hover:opacity-100 transition-opacity"></div>

            <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${categoryBadge.color} shadow-xs`}>
                        {categoryBadge.label}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <i className="fas fa-shield-alt text-emerald-600"></i> ضمان الجودة
                    </span>
                </div>

                <div className="relative mb-5 flex justify-center group-hover:scale-105 transition-transform duration-500">
                    <div className="w-20 h-20 md:w-22 md:h-22 rounded-2xl bg-gradient-to-br from-[#21808D] via-[#26A69A] to-[#124C53] flex items-center justify-center shadow-[0_12px_24px_rgba(33,128,141,0.35)] border-4 border-white ring-1 ring-gray-100 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/35 to-transparent"></div>
                        <i className={`${service.icon || 'fas fa-concierge-bell'} text-3xl md:text-4xl text-white drop-shadow-md relative z-10 group-hover:animate-bounce-slow`}></i>
                    </div>
                </div>

                <div className="text-center mb-4">
                    <h3 className="text-lg md:text-xl font-black mb-2 text-[#13343B] group-hover:text-[#21808D] transition-colors leading-snug">
                        {service.name_ar}
                    </h3>
                    <p className="text-[#626C71] text-xs md:text-sm leading-relaxed line-clamp-2">
                        {service.description_ar}
                    </p>
                </div>

                {service.includes && service.includes.length > 0 && (
                    <div className="space-y-1.5 mb-4 py-2 border-y border-dashed border-gray-100 text-right">
                        {service.includes.slice(0, 2).map((inc, i) => (
                            <div key={i} className="flex items-center gap-1.5 text-[11px] md:text-xs text-[#626C71]">
                                <i className="fas fa-check-circle text-[#21808D] text-[10px]"></i>
                                <span className="truncate">{inc}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="mt-2 w-full pt-2">
                <div className="bg-[#F4FBFB] border border-[#21808D]/20 rounded-2xl p-3 mb-3 text-center">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-bold text-[#626C71]">السعر الأساسي:</span>
                        <span className="text-base font-black text-[#21808D]">
                            {priceDisplay}
                        </span>
                    </div>
                    {discountPct > 0 && (
                        <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100/70 py-1 px-2 rounded-lg">
                            <i className="fas fa-percentage text-emerald-600"></i>
                            <span>خصم {discountPct}% عند دفع {advancePct > 0 ? `عربون ${advancePct}%` : 'الطلب'} إلكترونياً</span>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                    <button
                        onClick={() => onBookClick(service)}
                        className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#21808D] to-[#1D7480] text-white font-bold text-xs md:text-sm shadow-md hover:shadow-lg hover:from-[#1D7480] hover:to-[#175C66] transition-all transform active:scale-95 flex items-center justify-center gap-1.5"
                    >
                        <i className="fas fa-calendar-check"></i>
                        <span>احجز الآن</span>
                    </button>
                    <button
                        onClick={() => onDetailsClick(service)}
                        className="py-2.5 px-3 rounded-xl bg-gray-50 border border-gray-200 text-[#13343B] font-bold text-xs md:text-sm hover:bg-gray-100 hover:text-[#21808D] transition-colors flex items-center justify-center gap-1.5"
                    >
                        <i className="fas fa-eye text-gray-500"></i>
                        <span>معاينة</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

interface ServicesSectionProps {
    onServiceClick: (service: Service) => void;
}

const ServicesSection: React.FC<ServicesSectionProps> = ({ onServiceClick }) => {
    const appContext = useContext(AppContext);
    void appContext?.settingsVersion;
    const [activeCategory, setActiveCategory] = useState<string>('all');
    const servicesGridRef = useRef<HTMLDivElement>(null);
    const services = appContext?.services || [];

    const priorityOrder = ['mosque_carpets', 'home_cleaning_deep', 'home_cleaning_regular', 'office_carpet', 'antique_sofa'];
    const sortedServices = [...services].sort((a, b) => {
        const indexA = priorityOrder.indexOf(a.id);
        const indexB = priorityOrder.indexOf(b.id);
        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return 0;
    });

    const brandNameCheck = String(appData.company_info.name_ar || '').toLowerCase();
    const isDefaultCleanMasterTenant = brandNameCheck.includes('كلين ماستر') || brandNameCheck.includes('clean master');
    const configuredCategories = (appData.categories && appData.categories.length > 0)
        ? appData.categories
        : isDefaultCleanMasterTenant
          ? [
              { id: 'home_cleaning', name: 'منازل وفلل 🏠', icon: 'fas fa-home' },
              { id: 'furniture', name: 'مفروشات وصالونات 🛋️', icon: 'fas fa-couch' },
              { id: 'carpets_curtains', name: 'سجاد وموكيت 🧶', icon: 'fas fa-rug' },
              { id: 'finishing', name: 'تشطيبات ودهان 🧱', icon: 'fas fa-paint-roller' },
            ]
          : [];

    const dynamicExtraCategories = services
        .map(s => s.category)
        .filter((cat): cat is string => Boolean(cat) && !configuredCategories.some(c => c.id === cat || c.name === cat))
        .filter((cat, idx, arr) => arr.indexOf(cat) === idx)
        .map(cat => ({ id: cat, name: cat, icon: 'fas fa-tag' }));

    const categories: { id: string; name: string; icon?: string }[] = [
        { id: 'all', name: 'الكل 🌀', icon: 'fas fa-th-large' },
        ...configuredCategories,
        ...dynamicExtraCategories,
    ];

    const handleCategoryClick = (categoryId: string) => {
        setActiveCategory(categoryId);
        setTimeout(() => {
            if (servicesGridRef.current) {
                const yOffset = -100;
                const element = servicesGridRef.current;
                const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
                window.scrollTo({ top: y, behavior: 'smooth' });
            }
        }, 100);
    };

    const filteredServices = sortedServices.filter(s => {
        if (activeCategory === 'all') return true;
        return s.category === activeCategory;
    });

    const handleDirectBook = (service: Service) => {
        appContext?.openBookingModal(service);
    };

    return (
        <section id="services" className="py-24 bg-[#F8FAFB] relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-50/50 rounded-bl-full opacity-50 pointer-events-none blur-3xl"></div>
            <div className="absolute bottom-0 left-0 w-80 h-80 bg-green-50/50 rounded-tr-full opacity-50 pointer-events-none blur-3xl"></div>

            <div className="container mx-auto px-4 relative z-10">
                <div className="text-center mb-16">
                    <div className="inline-flex items-center gap-2 bg-[#21808D]/10 text-[#21808D] px-4 py-1.5 rounded-full text-xs md:text-sm font-bold mb-3">
                        <i className="fas fa-sparkles"></i> خدمات احترافية معتمدة
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black mb-4 text-[#13343B]">
                        خدمات {appData.company_info.name_ar} ✨
                    </h2>
                    <div className="w-24 h-1.5 bg-[#21808D] mx-auto rounded-full mb-6"></div>
                    <p className="text-base md:text-lg text-[#626C71] max-w-2xl mx-auto">
                        {appData.company_info.description_ar} 🏆
                    </p>
                </div>

                <div className="flex flex-wrap justify-center gap-2.5 mb-12 sticky top-[70px] z-30 bg-[#F8FAFB]/90 backdrop-blur-md py-4 md:static md:bg-transparent md:py-0 rounded-b-2xl md:rounded-none transition-all">
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => handleCategoryClick(cat.id)}
                            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 md:py-3 rounded-2xl font-bold transition-all duration-300 text-xs md:text-sm border shadow-xs ${
                                activeCategory === cat.id
                                ? 'bg-[#21808D] text-white shadow-lg border-[#21808D] transform scale-105'
                                : 'bg-white border-gray-200 text-[#626C71] hover:bg-white hover:shadow-md hover:text-[#21808D] hover:border-[#21808D]/30'
                            }`}
                        >
                            <i className={cat.icon || 'fas fa-tag'}></i>
                            {cat.name}
                        </button>
                    ))}
                </div>

                <div ref={servicesGridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 md:gap-8 mb-24 scroll-mt-28">
                    {filteredServices.length > 0 ? (
                        filteredServices.map(service => (
                            <ServiceCard
                                key={service.id}
                                service={service}
                                onBookClick={handleDirectBook}
                                onDetailsClick={() => onServiceClick(service)}
                            />
                        ))
                    ) : (
                        <div className="col-span-full text-center py-10">
                            {services.length === 0 ? (
                                <LoadingSpinner message="جاري تحميل الخدمات..." />
                            ) : (
                                <p className="text-[#626C71] font-bold">لا توجد خدمات في هذا القسم حالياً.</p>
                            )}
                        </div>
                    )}
                </div>

                {appData.before_after && appData.before_after.length > 0 && (
                    <div className="mt-20 pt-10 border-t border-gray-200/60">
                        <div className="text-center mb-12">
                            <div className="inline-block bg-[#22C55E]/10 text-[#22C55E] px-4 py-1 rounded-full text-xs font-bold mb-3">
                                نتائج حقيقية موثقة
                            </div>
                            <h2 className="text-3xl md:text-4xl font-black mb-3 text-[#13343B]">قبل وبعد الخدمة ✨</h2>
                            <p className="text-[#626C71]">حرك المؤشر لترى الفرق المذهل مع فريق {appData.company_info.name_ar}</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 max-w-6xl mx-auto">
                            {appData.before_after.map((item, index) => (
                                <BeforeAfterSlider key={index} item={item} />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
};

export default ServicesSection;
