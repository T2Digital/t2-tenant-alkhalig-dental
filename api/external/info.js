// api/external/info.js
import { appData } from '../../constants.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-T2-Secret, X-Secret-Token, X-Api-Key');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  return res.status(200).json({
    status: 'success',
    brand: 'clean_master',
    company: {
      name_ar: appData.company_info.name_ar,
      name_en: appData.company_info.name_en,
      description_ar: appData.company_info.description_ar,
      phone: appData.company_info.phone,
      whatsapp: appData.company_info.whatsapp,
      payment_number: appData.company_info.payment_number,
      payment_methods_supported: ["Instapay", "Vodafone Cash", "Orange Cash", "Etisalat Cash", "Cash on Delivery"],
      working_hours: appData.company_info.working_hours,
      locations: appData.company_info.locations
    },
    pricing_and_discount_rules: {
      discount_percentage: 10,
      advance_payment_percentage: 25,
      discount_policy_ar: "يحصل العميل على خصم فوري 10% على إجمالي قيمة الأوردر عند دفع عربون حجز بنسبة ربع القيمة (25%) مقدماً عبر إنستاباي أو فودافون كاش على رقم 01013373634، والمتبقي (75%) يُدفع عند انتهاء الخدمة. في حالة الدفع كاش بالكامل بعد المعاينة لا يُطبق خصم الـ 10%.",
      calculation_formula: {
        electronic_payment_flow: {
          step_1_discount: "خصم 10% من الإجمالي الأساسي (basePrice * 0.10)",
          step_2_net_price: "السعر الصافي النهائي بعد الخصم (basePrice - discountAmount)",
          step_3_advance_deposit: "عربون تأكيد الحجز المطلوب = ربع المبلغ الصافي (finalPrice * 0.25)",
          step_4_remaining_balance: "المتبقي عند إتمام الخدمة = ثلاثة أرباع المبلغ (finalPrice * 0.75)"
        },
        cash_payment_flow: {
          advance_deposit: 0,
          discount_amount: 0,
          final_price: "basePrice كامل بدون خصم يدفع عند إتمام العمل"
        }
      }
    },
    services: appData.services.map(s => ({
      id: s.id,
      name_ar: s.name_ar,
      price: s.price,
      type: s.type,
      category: s.category,
      description_ar: s.description_ar,
      includes: s.includes,
      pricing_unit_ar: s.type === 'meter' ? 'لكل متر مربع' : s.type === 'fixed' ? 'سعر ثابت للقطعة/الطقم' : 'بعد المعاينة'
    }))
  });
}
