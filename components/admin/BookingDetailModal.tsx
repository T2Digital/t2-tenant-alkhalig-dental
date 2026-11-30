import React, { useState } from 'react';
import { Booking, BookingStatus } from '../../types';
import { appData } from '../../constants';

interface BookingDetailModalProps {
    booking: Booking | null;
    onClose: () => void;
    onStatusChange: (bookingId: string, status: BookingStatus) => Promise<void>;
}

const getUnitLabel = (type?: string) => {
    switch (type) {
        case 'meter': return 'متر';
        case 'hour': return 'ساعة';
        case 'session': return 'جلسة';
        case 'consultation': return 'معاينة';
        default: return 'قطعة';
    }
};

const BookingDetailModal: React.FC<BookingDetailModalProps> = ({ booking, onClose, onStatusChange }) => {
    const [status, setStatus] = useState<BookingStatus>(booking?.status || 'new');
    const [isUpdating, setIsUpdating] = useState(false);

    if (!booking) return null;

    const handleStatusChange = async () => {
        setIsUpdating(true);
        try {
            await onStatusChange(booking.bookingId, status);
            onClose();
        } catch {
            // Parent handles error toast
        } finally {
            setIsUpdating(false);
        }
    };

    const handlePrintReceipt = () => {
        const company = appData.company_info;
        const remainingBalance = Math.max(0, (booking.finalPrice || 0) - (booking.advancePayment || 0));
        const rowsHtml = (booking.services || []).map(s => `
            <tr>
                <td style="padding:8px;border:1px solid #cbd5e1;">${s.name_ar}</td>
                <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${s.quantity || 1} ${getUnitLabel(s.type)}</td>
                <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${(s.price || 0).toLocaleString()} ج.م</td>
                <td style="padding:8px;border:1px solid #cbd5e1;text-align:left;font-weight:bold;">${(s.totalPrice || 0).toLocaleString()} ج.م</td>
            </tr>
        `).join('');

        const win = window.open('', '_blank', 'width=800,height=900');
        if (!win) return;
        win.document.write(`
            <!DOCTYPE html>
            <html dir="rtl" lang="ar">
            <head>
                <meta charset="utf-8" />
                <title>إيصال حجز #${booking.bookingId}</title>
                <style>
                    body { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #0f172a; padding: 28px; margin: 0; }
                    .box { max-width: 720px; margin: 0 auto; border: 2px solid #21808D; border-radius: 16px; padding: 24px; }
                    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px dashed #cbd5e1; padding-bottom: 16px; margin-bottom: 16px; }
                    h1 { margin: 0 0 6px; color: #21808D; font-size: 24px; }
                    .meta { font-size: 13px; color: #475569; line-height: 1.7; }
                    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; }
                    th { background: #f1f5f9; padding: 10px 8px; border: 1px solid #cbd5e1; text-align: right; }
                    .totals { background: #f8fafc; padding: 14px; border-radius: 12px; border: 1px solid #e2e8f0; font-size: 14px; line-height: 1.9; }
                    .footer { margin-top: 20px; text-align: center; font-size: 12px; color: #64748b; }
                    @media print { button { display: none; } body { padding: 0; } .box { border-width: 1px; } }
                </style>
            </head>
            <body>
                <div class="box">
                    <div class="header">
                        <div>
                            <h1>${company.name_ar}</h1>
                            <div class="meta">
                                الهاتف: ${company.phone}<br/>
                                ${company.commercialRegister ? `سجل تجاري: <b>${company.commercialRegister}</b><br/>` : ''}
                                ${company.taxCardNumber ? `بطاقة ضريبية: <b>${company.taxCardNumber}</b>` : ''}
                            </div>
                        </div>
                        <div style="text-align:left;" class="meta">
                            <div><b>إيصال حجز خدمة</b></div>
                            <div>رقم الحجز: <b>#${booking.bookingId}</b></div>
                            <div>التاريخ: ${booking.date} | ${booking.time}</div>
                            <div>الدفع: ${booking.paymentMethod === 'cash' ? 'نقدي (كاش)' : 'دفع إلكتروني'}</div>
                        </div>
                    </div>

                    <div class="meta" style="margin-bottom:14px;">
                        <b>بيانات العميل:</b> ${booking.customerName} — ${booking.phone}<br/>
                        <b>العنوان:</b> ${booking.address}
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th>الخدمة</th>
                                <th style="text-align:center;">الكمية / الوحدة</th>
                                <th style="text-align:center;">السعر</th>
                                <th style="text-align:left;">الإجمالي</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>

                    <div class="totals">
                        <div>الإجمالي الأساسي: <b>${(booking.basePrice || 0).toLocaleString()} ج.م</b></div>
                        ${booking.discountAmount > 0 ? `<div style="color:#059669;">خصم الدفع الإلكتروني: <b>-${booking.discountAmount.toLocaleString()} ج.م</b></div>` : ''}
                        <div style="font-size:16px;color:#21808D;">الصافي النهائي: <b>${(booking.finalPrice || 0).toLocaleString()} ج.م</b></div>
                        ${booking.advancePayment > 0 ? `<div>العربون المدفوع: <b>${booking.advancePayment.toLocaleString()} ج.م</b> | المتبقي عند التنفيذ: <b>${remainingBalance.toLocaleString()} ج.م</b></div>` : ''}
                    </div>

                    <div class="footer">شكراً لثقتكم في ${company.name_ar}</div>
                </div>
                <script>setTimeout(() => window.print(), 250);</script>
            </body>
            </html>
        `);
        win.document.close();
    };

    const serviceDisplay = (booking.services && booking.services.length > 0)
        ? booking.services.map(s => `${s.name_ar} (${s.quantity || 1} ${getUnitLabel(s.type)})`).join('، ')
        : 'لا توجد خدمات محددة';

    const paymentLink = booking.paymentMethod === 'electronic' && booking.finalPrice > 0
        ? `https://wa.me/${appData.company_info.whatsapp}?text=مرحباً، أود دفع مبلغ ${booking.finalPrice} جنيه لحجز رقم ${booking.bookingId}`
        : null;

    return (
        <div className="fixed inset-0 bg-black/70 flex justify-center items-center z-[1001] p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true">
            <div className="bg-[#FCFCF9] text-[#13343B] rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="p-6">
                    <div className="flex justify-between items-start pb-4 border-b border-[#5E5240]/[0.2]">
                        <div>
                            <h3 className="text-2xl font-bold text-[#21808D]">تفاصيل الحجز #{booking.bookingId}</h3>
                            {(appData.company_info.commercialRegister || appData.company_info.taxCardNumber) && (
                                <p className="text-xs text-[#626C71] mt-1">
                                    {appData.company_info.commercialRegister && `س.ت: ${appData.company_info.commercialRegister} `}
                                    {appData.company_info.taxCardNumber && `• ب.ض: ${appData.company_info.taxCardNumber}`}
                                </p>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handlePrintReceipt}
                                className="px-3 py-1.5 rounded-lg bg-[#21808D] text-white text-xs font-bold hover:bg-[#1D7480] flex items-center gap-1.5 shadow-sm"
                            >
                                <i className="fas fa-print"></i>
                                <span>طباعة إيصال / فاتورة</span>
                            </button>
                            <button onClick={onClose} className="text-[#626C71] hover:text-[#13343B] text-2xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#5E5240]/[0.12] transition-colors">&times;</button>
                        </div>
                    </div>

                    <div className="py-4 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                        <DetailItem label="الاسم" value={booking.customerName} />
                        <DetailItem label="الهاتف" value={booking.phone} />
                        <DetailItem label="التاريخ" value={booking.date} />
                        <DetailItem label="الوقت" value={booking.time} />
                        <DetailItem label="التكلفة النهائية" value={`${(booking.finalPrice || 0).toLocaleString()} جنيه`} />
                        <DetailItem label="طريقة الدفع" value={booking.paymentMethod === 'cash' ? 'نقدي' : 'إلكتروني'} />
                        {booking.discountAmount > 0 && (
                            <DetailItem label="الخصم المطبق" value={`${booking.discountAmount} جنيه`} />
                        )}
                        {booking.advancePayment > 0 && (
                            <DetailItem label="العربون المدفوع" value={`${booking.advancePayment} جنيه (مسدد)`} />
                        )}
                        {booking.advancePayment > 0 && (
                            <DetailItem label="المتبقي للتحصيل" value={`${Math.max(0, (booking.finalPrice || 0) - (booking.advancePayment || 0)).toLocaleString()} جنيه`} />
                        )}
                        <div className="md:col-span-2">
                            <DetailItem label="العنوان" value={booking.address} />
                        </div>
                        <div className="md:col-span-2">
                            <DetailItem label="الخدمات" value={serviceDisplay} />
                        </div>

                        {booking.notes && (
                            <div className="md:col-span-2">
                                <DetailItem label="ملاحظات" value={booking.notes} />
                            </div>
                        )}

                        {paymentLink && (
                            <div className="md:col-span-2">
                                <strong className="font-semibold text-[#13343B] block mb-1">رابط الدفع:</strong>
                                <a href={paymentLink} target="_blank" rel="noopener noreferrer" className="text-[#21808D] font-semibold hover:underline">
                                    <i className="fab fa-whatsapp"></i> إرسال تذكير بالدفع عبر واتساب
                                </a>
                            </div>
                        )}

                        {booking.photos && booking.photos.length > 0 && (
                            <div className="md:col-span-2">
                                <strong className="font-semibold text-[#13343B] block mb-1">صور المكان:</strong>
                                <div className="flex gap-4 flex-wrap mt-1">
                                    {booking.photos.map((photo, index) => (
                                        <a key={index} href={photo.url} target="_blank" rel="noopener noreferrer" className="text-sm text-[#21808D] hover:underline">
                                            <img src={photo.thumb} alt={`Photo ${index + 1}`} className="w-20 h-20 rounded-md object-cover border" />
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}

                        {booking.paymentProof && (
                            <div className="md:col-span-2">
                                <strong className="font-semibold text-[#13343B] block mb-1">إثبات الدفع:</strong>
                                <a href={booking.paymentProof.url} target="_blank" rel="noopener noreferrer">
                                    <img src={booking.paymentProof.thumb} alt="Payment Proof" className="w-20 h-20 rounded-md object-cover border" />
                                </a>
                            </div>
                        )}
                    </div>

                    <div className="pt-4 border-t border-[#5E5240]/[0.2] bg-gray-50 -mx-6 -mb-6 p-6">
                        <div className="flex flex-col gap-2">
                            <label className="text-sm font-semibold text-[#13343B]">تحديث الحالة (سيتم إشعار العميل):</label>
                            <div className="flex flex-col sm:flex-row items-center gap-4">
                                <select
                                    value={status}
                                    onChange={e => setStatus(e.target.value as BookingStatus)}
                                    className="flex-grow w-full sm:w-auto px-4 py-2 border border-[#5E5240]/[0.2] rounded-lg bg-white focus:border-[#21808D] focus:ring-1 focus:ring-[#21808D]/50 outline-none text-sm font-medium"
                                >
                                    <option value="new">🆕 جديد</option>
                                    <option value="confirmed">✅ مؤكد</option>
                                    <option value="in-progress">🚚 قيد التنفيذ</option>
                                    <option value="completed">🎉 مكتمل</option>
                                    <option value="cancelled">❌ ملغى</option>
                                </select>
                                <button
                                    onClick={handleStatusChange}
                                    disabled={isUpdating || status === booking.status}
                                    className="w-full sm:w-auto px-6 py-2 bg-[#21808D] text-white font-semibold rounded-lg hover:bg-[#1D7480] transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed shadow-sm"
                                >
                                    {isUpdating ? <i className="fas fa-spinner animate-spin"></i> : <><i className="fas fa-save mr-2"></i>حفظ وإشعار</>}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const DetailItem: React.FC<{ label: string; value: string | null | undefined }> = ({ label, value }) => (
    <div>
        <strong className="font-semibold text-[#13343B] block">{label}:</strong>
        <span className="text-[#626C71]">{value || ' - '}</span>
    </div>
);

export default BookingDetailModal;
