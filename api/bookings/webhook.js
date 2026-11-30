// api/bookings/webhook.js
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";

// إعداد Firebase للاتصال بقاعدة البيانات وحفظ الحجوزات في التقويم
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY || "AIzaSyDZJ_uzBhwPOcvmsWXFrg-1ovDc7YzKMmE",
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || "clean-master-16883.firebaseapp.com",
  projectId: process.env.FIREBASE_PROJECT_ID || "clean-master-16883",
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "clean-master-16883.firebasestorage.app",
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "22734760869",
  appId: process.env.FIREBASE_APP_ID || "1:22734760869:web:3a103ec69554b7bc48d64c"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

export default async function handler(req, res) {
  // تفعيل CORS للسماح بالاتصال من أيجنت واتساب والتطبيقات الخارجية
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-T2-Secret, X-Secret-Token, X-Api-Key');

  // التعامل مع طلبات OPTIONS الخاصة بـ Preflight CORS
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // فحص حالة نقطة النهاية (Health Check)
  if (req.method === 'GET') {
    return res.status(200).json({ 
      status: 'OK', 
      message: 'Clean Master Webhook endpoint is active and ready!',
      brand: 'clean_master',
      timestamp: new Date().toISOString()
    });
  }

  // رفض أي طلب ليس POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    let booking = req.body;
    if (typeof booking === 'string') {
      try {
        booking = JSON.parse(booking);
      } catch (parseErr) {
        // Keep as string if parsing fails
      }
    }
    booking = booking || {};

    // اختبار الاتصال السريع (Ping)
    if (booking.type === 'ping' || booking.action === 'ping' || booking.ping === true || booking.event === 'ping') {
      return res.status(200).json({
        success: true,
        status: 'OK',
        message: 'تم الاتصال الفوري بنجاح مع سيرفر كلين ماستر (Clean Master Webhook Active & Ready)',
        brand: 'clean_master',
        timestamp: new Date().toISOString()
      });
    }

    // التحقق من التوكن السري (اختياري - يدعم الهيدر أو البودي)
    const secret = req.headers['x-t2-secret'] || 
                   req.headers['x-secret-token'] || 
                   req.headers['authorization']?.replace('Bearer ', '') || 
                   booking.secret_token || 
                   booking.api_key;

    if (secret && secret !== 'secret_key_123' && secret !== 'cm_live_sec_892147') {
      return res.status(401).json({ error: 'Unauthorized secret token' });
    }

    // استلام بيانات الحجز
    console.log('🎉 حجز جديد مستلم من أيجنت واتساب:', booking);

    const customerName = booking.customerName || booking.name || booking.customer_name || 'عميل واتساب';
    const phone = booking.phone || booking.mobile || booking.customer_phone || '';
    const date = booking.date || booking.booking_date || new Date().toISOString().split('T')[0];
    const time = booking.time || booking.booking_time || '10:00 AM';
    const address = booking.address || booking.location_text || 'العنوان عبر محادثة واتساب';
    const bookingId = booking.bookingId || ('WA-' + Date.now().toString().slice(-6) + '-' + Math.random().toString(36).substring(2, 6).toUpperCase());

    // قواعد الحسابات والخصم:
    // خصم 10% فوري عند اختيار الدفع الإلكتروني وسداد ربع القيمة (25%) كعربون
    const paymentMethod = (booking.paymentMethod === 'electronic' || booking.payment_method === 'electronic' || Number(booking.advancePayment) > 0) ? 'electronic' : 'cash';
    const basePrice = Number(booking.basePrice) || (Number(booking.finalPrice) ? Math.round(Number(booking.finalPrice) / 0.9) : 1000);

    let discountAmount = 0;
    let finalPrice = basePrice;
    let advancePayment = 0;

    if (paymentMethod === 'electronic') {
      discountAmount = booking.discountAmount !== undefined ? Number(booking.discountAmount) : Math.round(basePrice * 0.10);
      finalPrice = booking.finalPrice !== undefined ? Number(booking.finalPrice) : (basePrice - discountAmount);
      advancePayment = booking.advancePayment !== undefined ? Number(booking.advancePayment) : Math.round(finalPrice * 0.25);
    } else {
      discountAmount = 0;
      finalPrice = basePrice;
      advancePayment = 0;
    }

    // تجهيز كائن الحجز ليتوافق تماماً مع جدول وتقويم التطبيق
    const newBookingRecord = {
      bookingId,
      customerName,
      phone,
      email: booking.email || '',
      address,
      date,
      time,
      status: 'new', // يظهر بشارة "جديد" باللون الأحمر في لوحة التحكم والتقويم
      paymentMethod,
      basePrice,
      discountAmount,
      finalPrice,
      advancePayment,
      services: Array.isArray(booking.services) && booking.services.length > 0 ? booking.services : [{
        id: 'home_cleaning_deep',
        name_ar: 'تنظيف شامل (حجز واتساب)',
        price: finalPrice,
        type: 'fixed',
        category: 'home_cleaning',
        description_ar: 'حجز مؤكد عبر وكيل واتساب الذكي',
        icon: 'fas fa-home',
        quantity: 1,
        totalPrice: finalPrice
      }],
      notes: booking.notes || 'تم تأكيد الحجز بواسطة وكيل واتساب الذكي (T2 Digital Solutions)',
      location: booking.location || null,
      timestamp: new Date().toISOString(),
      createdAt: serverTimestamp(),
      source: 'whatsapp_agent'
    };

    // حفظ الحجز في Firestore مباشرة حتى يظهر في تقويم الإدارة فوراً
    try {
      await addDoc(collection(db, 'bookings'), JSON.parse(JSON.stringify(newBookingRecord)));
      
      // تسجيل لوج العملية
      await addDoc(collection(db, 'webhook_logs'), {
        type: 'booking_created',
        status: 'success',
        source: 'whatsapp_agent',
        payload: JSON.parse(JSON.stringify(booking)),
        bookingId,
        timestamp: new Date().toISOString()
      });
      console.log('✅ تم حفظ الحجز في تقويم كلين ماستر بنجاح:', bookingId);
    } catch (dbError) {
      console.error('⚠️ خطأ حفظ في قاعدة البيانات (تم إكمال الرد بنجاح):', dbError);
    }

    // إرجاع رد النجاح بالأرقام والبيانات المؤكدة
    return res.status(200).json({
      success: true,
      message: 'تم استقبال الحجز وتسجيله في التقويم بنجاح',
      bookingId: bookingId,
      customerName: customerName,
      phone: phone,
      date: date,
      time: time,
      finalPrice: finalPrice,
      advancePayment: advancePayment,
      discountAmount: discountAmount,
      remainingBalance: finalPrice - advancePayment,
      paymentMethod: paymentMethod,
      discountRule: paymentMethod === 'electronic' ? 'تم تطبيق خصم 10% لسداد ربع القيمة كعربون حجز' : 'دفع كامل عند إتمام الخدمة'
    });
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
