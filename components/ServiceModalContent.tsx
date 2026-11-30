import React, { useContext, useEffect } from 'react';
import { Service } from '../types';
import { AppContext } from '../App';
import { appData } from '../constants';
import { trackViewContent } from '../api/pixelTracker';

interface ServiceModalContentProps {
    service: Service;
}

const ServiceModalContent: React.FC<ServiceModalContentProps> = ({ service }) => {
    const appContext = useContext(AppContext);

    useEffect(() => {
        if (service) {
            trackViewContent(service);
        }
    }, [service?.id]);

    const priceDisplay = service.type === 'consultation' ? 'السعر بعد المعاينة والتقييم' :
        service.type === 'meter' ? `${service.price} جنيه لكل متر مربع` :
        `${service.price} جنيه`;

    const duration = service.type === 'meter' ? 'حسب المساحة المقدرة' : '2 - 4 ساعات عمل';

    const discountPct = Number(appData.config.discount_percentage ?? 10);
    const advancePct = Number(appData.config.advance_payment_percentage ?? 25);
    const brandName = appData.company_info.name_ar || 'فريقنا';
    const whatsappInquiryMsg = `مرحباً ${brandName}، أود الاستفسار عن خدمة: *${service.name_ar}* (السعر: ${priceDisplay})`;
    const whatsappUrl = `https://wa.me/${appData.config.whatsapp_number}?text=${encodeURIComponent(whatsappInquiryMsg)}`;

    const hasValidCustomVideo = Boolean(service.video_url && !/youtube\.com\/embed\/(P2-IZj-s3PI|c6zt_s5gU0I|jJzF-BTv-0o|y2l2F2DTs0k|sL9s9x7pW-I|kH8WbY80y-I|m7w0-v7aJcI|QAU2e8G-0F4|J7VzZN4aY9g|y-a9yI-iR0s|S_B7WCEsS-s|lCPr_3-yeI4|bXmQyY2eWJ4|u_Fz7d-a16I|V-bS0s5-y6s|yCj2f_MLt8M|rVZyAAM4i4A)/.test(service.video_url));

    return (
        <div className="space-y-6">
            {/* Video or Branded Service Preview */}
            {hasValidCustomVideo ? (
                <div className="w-full h-52 md:h-72 rounded-2xl bg-black overflow-hidden shadow-md border border-gray-100">
                    <iframe
                        className="w-full h-full"
                        src={service.video_url}
                        title={service.name_ar}
                        frameBorder="0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                    ></iframe>
                </div>
            ) : (
                <div className="w-full h-44 md:h-56 rounded-2xl bg-gradient-to-br from-[#21808D]/15 via-[#26A69A]/10 to-transparent flex flex-col items-center justify-center text-[#21808D] border border-[#21808D]/20">
                    <div className="w-16 h-16 rounded-2xl bg-[#21808D] text-white flex items-center justify-center text-3xl shadow-lg mb-2">
                        <i className={service.icon}></i>
                    </div>
                    <span className="text-sm font-bold text-[#13343B]">{service.name_ar}</span>
                </div>
            )}

            <div className="text-right space-y-4">
                <div>
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-2xl font-black text-[#13343B]">{service.name_ar}</h3>
                        <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full font-bold flex items-center gap-1.5">
                            <i className="fas fa-check-double text-emerald-600"></i> ضمان الرضا 100%
                        </span>
                    </div>
                    <p className="text-[#626C71] text-sm leading-relaxed">{service.description_ar}</p>
                </div>

                {/* What's Included */}
                {service.includes && service.includes.length > 0 && (
                    <div className="bg-[#F8FAFB] p-4 rounded-2xl border border-gray-100">
                        <h4 className="text-[#21808D] mb-3 flex items-center gap-2 font-bold text-sm">
                            <i className="fas fa-list-check"></i> تفاصيل ومشتملات الخدمة:
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {service.includes.map((item, index) => (
                                <div key={index} className="flex items-center gap-2 text-xs md:text-sm text-[#475569] bg-white p-2.5 rounded-xl border border-gray-100">
                                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-bold flex-shrink-0">✓</span>
                                    <span>{item}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Pricing & Offer Card */}
                <div className="bg-gradient-to-r from-[#21808D]/10 via-[#E0F7FA]/40 to-white p-4 rounded-2xl border border-[#21808D]/20 space-y-2.5">
                    <div className="flex justify-between items-center py-1 border-b border-gray-200/60">
                        <span className="text-sm font-bold text-[#13343B]">التسعير الأساسي:</span>
                        <span className="text-base font-black text-[#21808D]">{priceDisplay}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-gray-200/60 text-xs">
                        <span className="text-[#626C71]">المدة المتوقعة للتنفيذ:</span>
                        <span className="font-semibold text-[#13343B]">{duration}</span>
                    </div>
                    {discountPct > 0 && (
                      <div className="flex justify-between items-center py-1 text-xs text-emerald-800 font-bold bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                          <span>العرض الحالي (دفع إلكتروني):</span>
                          <span>خصم {discountPct}% عند دفع عربون {advancePct}%</span>
                      </div>
                    )}
                </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button 
                    onClick={() => appContext?.openBookingModal(service)}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold bg-gradient-to-r from-[#21808D] to-[#1D7480] text-white shadow-lg hover:shadow-xl transition-all transform active:scale-95 text-base"
                >
                    <i className="fas fa-calendar-check text-lg"></i>
                    <span>احجز هذه الخدمة الآن</span>
                </button>
                <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold bg-[#25D366] text-white shadow-md hover:bg-[#20b85c] transition-all transform active:scale-95 text-base"
                >
                    <i className="fab fa-whatsapp text-xl"></i>
                    <span>استفسار واتساب</span>
                </a>
            </div>
        </div>
    );
};

export default ServiceModalContent;