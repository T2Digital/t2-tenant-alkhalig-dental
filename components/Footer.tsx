import React, { useContext } from 'react';
import { appData } from '../constants';
import { AppContext } from '../App';

const Footer: React.FC = () => {
    const appContext = useContext(AppContext);
    void appContext?.settingsVersion;

    const { company_info, config } = appData;
    const isCashEnabled = config.enableCash !== false;
    const services = appContext?.services?.length ? appContext.services : appData.services;
    const waDigits = String(company_info.whatsapp || company_info.phone || '').replace(/[^0-9]/g, '');
    const waHref = waDigits.startsWith('0') ? `https://wa.me/2${waDigits}` : `https://wa.me/${waDigits}`;

    return (
        <footer className="bg-[#FCFCF9] border-t border-[#5E5240]/[0.2] pt-10 pb-5">
            <div className="container mx-auto px-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-8 text-center md:text-right">
                    <div className="flex flex-col items-center md:items-start">
                        <div className="flex items-center gap-2 no-underline mb-4">
                            {company_info.logoUrl ? (
                                <img
                                    src={company_info.logoUrl}
                                    alt={company_info.name_ar}
                                    className="h-16 w-16 object-cover rounded-xl shadow-sm"
                                />
                            ) : (
                                <div className="h-12 w-12 rounded-xl bg-[#21808D] text-white flex items-center justify-center font-black text-xl">
                                    {(company_info.name_ar || 'خ').slice(0, 1)}
                                </div>
                            )}
                            <span className="text-xl font-bold text-[#21808D]">{company_info.name_ar}</span>
                        </div>
                        <p className="text-[#626C71] text-sm leading-relaxed">{company_info.description_ar}</p>

                        {(company_info.commercialRegister || company_info.taxCardNumber) && (
                            <div className="mt-3 text-xs text-[#13343B] bg-[#21808D]/[0.06] border border-[#21808D]/20 rounded-xl px-3 py-2 space-y-1 w-full">
                                {company_info.commercialRegister && (
                                    <div className="font-bold">📄 سجل تجاري: <span className="font-mono">{company_info.commercialRegister}</span></div>
                                )}
                                {company_info.taxCardNumber && (
                                    <div className="font-bold">🧾 بطاقة ضريبية: <span className="font-mono">{company_info.taxCardNumber}</span></div>
                                )}
                            </div>
                        )}

                        {!isCashEnabled && (
                            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <i className="fas fa-credit-card"></i>
                                <span>الدفع إلكترونياً فقط (إنستاباي / محفظة)</span>
                            </div>
                        )}

                        <div className="flex gap-3 mt-4">
                            <a href={waHref} target="_blank" rel="noopener noreferrer" className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-500/[0.08] text-[#21808D] transition-all duration-200 hover:bg-[#21808D] hover:text-white transform hover:-translate-y-0.5"><i className="fab fa-whatsapp"></i></a>
                            <a href={`tel:${company_info.phone}`} className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-500/[0.08] text-[#21808D] transition-all duration-200 hover:bg-[#21808D] hover:text-white transform hover:-translate-y-0.5"><i className="fas fa-phone"></i></a>
                        </div>
                    </div>

                    <div>
                        <h4 className="text-lg font-semibold mb-4 text-[#13343B]">خدماتنا</h4>
                        <ul className="list-none p-0 m-0 space-y-2">
                            {services.slice(0, 4).map(service => (
                                <li key={service.id}><a href="/#services" className="text-[#626C71] no-underline transition-colors hover:text-[#21808D]">{service.name_ar}</a></li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h4 className="text-lg font-semibold mb-4 text-[#13343B]">مناطق الخدمة</h4>
                        <ul className="list-none p-0 m-0 space-y-2">
                            {company_info.locations.map(location => (
                                <li key={location} className="text-[#626C71]">{location}</li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h4 className="text-lg font-semibold mb-4 text-[#13343B]">تواصل معنا</h4>
                        <ul className="list-none p-0 m-0 space-y-2 text-sm">
                            <li className="flex items-center justify-center md:justify-start gap-2 text-[#626C71]">
                                <i className="fas fa-phone text-[#21808D]"></i> {company_info.phone}
                            </li>
                            <li className="flex items-center justify-center md:justify-start gap-2 text-[#626C71]">
                                <i className="fas fa-envelope text-[#21808D]"></i> {company_info.email}
                            </li>
                            <li className="flex items-center justify-center md:justify-start gap-2 text-[#626C71]">
                                <i className="fas fa-clock text-[#21808D]"></i> {company_info.working_hours || 'طوال أيام الأسبوع'}
                            </li>
                            <li className="flex items-center justify-center md:justify-start gap-2 text-[#626C71]">
                                <i className="fab fa-whatsapp text-[#21808D]"></i>
                                <a href={waHref} target="_blank" rel="noopener noreferrer" className="hover:text-[#21808D]">واتساب مباشر</a>
                            </li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-[#5E5240]/[0.2] pt-5 text-center text-[#626C71] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p>&copy; {new Date().getFullYear()} {company_info.name_ar}. جميع الحقوق محفوظة.</p>
                    <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium text-[#21808D] bg-[#21808D]/10 hover:bg-[#21808D]/20 transition-colors"
                    >
                        <i className="fab fa-whatsapp text-[11px]"></i>
                        <span>تواصل مباشر عبر واتساب</span>
                    </a>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
