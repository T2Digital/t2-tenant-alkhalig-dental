import { Router, Request, Response } from 'express';
import { db } from '../firebase';
import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  doc, 
  getDoc, 
  setDoc,
  serverTimestamp 
} from 'firebase/firestore';
import { appData } from '../constants';
import { Booking, BookingStatus, SelectedService } from '../types';

export const apiRouter = Router();

// Default keys
const DEFAULT_BRAND_API_KEY = "cm_live_sec_892147";
const DEFAULT_SECRET_TOKEN = "secret_key_123";

// Helper to generate booking ID
const generateBookingId = (prefix = 'WA'): string => {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
};

// Log webhook delivery helper
const logWebhookDelivery = async (
  type: string, 
  status: 'success' | 'failed' | 'ping', 
  payload: any, 
  response: any,
  source = 'whatsapp_agent'
) => {
  try {
    await addDoc(collection(db, 'webhook_logs'), {
      type,
      status,
      source,
      payload: JSON.parse(JSON.stringify(payload || {})),
      response: JSON.parse(JSON.stringify(response || {})),
      timestamp: new Date().toISOString(),
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.error('Failed to write webhook log to Firestore:', err);
  }
};

// -------------------------------------------------------------
// 1. Brand & Services Info API for External WhatsApp Agent
// -------------------------------------------------------------
apiRouter.get(['/external/brands/:brand/info', '/external/info'], async (req: Request, res: Response) => {
  try {
    const brand = req.params.brand || 'clean_master';

    // Retrieve active services from Firestore or fallback to appData
    let servicesList = appData.services;
    try {
      const servicesSnapshot = await getDocs(collection(db, 'services'));
      if (!servicesSnapshot.empty) {
        const fetched: any[] = [];
        servicesSnapshot.forEach(docSnap => fetched.push(docSnap.data()));
        if (fetched.length > 0) servicesList = fetched;
      }
    } catch (e) {
      console.warn('Could not read services from Firestore, using appData fallback');
    }

    const payload = {
      status: 'success',
      brand,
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
        discount_percentage: appData.config.discount_percentage, // 10%
        advance_payment_percentage: appData.config.advance_payment_percentage, // 25%
        discount_policy_ar: "يحصل العميل على خصم فوري 10% على إجمالي قيمة الأوردر عند دفع عربون حجز بنسبة ربع القيمة (25%) مقدماً عبر إنستاباي أو فودافون كاش على رقم 01013373634، والمتبقي (75%) يُدفع عند انتهاء الخدمة كاش أو إلكتروني. في حالة الدفع كاش بالكامل بعد المعاينة أو انتهاء الخدمة لا يُطبق خصم الـ 10%.",
        calculation_formula: {
          base_price: "مجموع (سعر كل خدمة × الكمية أو مساحة المتر)",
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
      booking_requirements: [
        { field: "customerName", label_ar: "اسم العميل", required: true },
        { field: "phone", label_ar: "رقم هاتف العميل", required: true },
        { field: "date", label_ar: "تاريخ الحجز (YYYY-MM-DD)", required: true },
        { field: "time", label_ar: "وقت الحجز (مثال: 10:00 AM)", required: true },
        { field: "address", label_ar: "العنوان التفصيلي (أو رابط GPS)", required: true },
        { field: "services", label_ar: "قائمة الخدمات المطلوبة مع الكميات/الأمتار", required: true },
        { field: "paymentMethod", label_ar: "طريقة الدفع ('electronic' مع عربون 25% للحصول على خصم 10%، أو 'cash')", required: true },
        { field: "advancePayment", label_ar: "قيمة العربون المدفوع (في حالة الدفع الإلكتروني)", required: false },
        { field: "paymentProof", label_ar: "رابط صورة إيصال التحويل (اختياري)", required: false },
        { field: "notes", label_ar: "أي ملاحظات إضافية من العميل", required: false }
      ],
      services: servicesList.map(s => ({
        id: s.id,
        name_ar: s.name_ar,
        price: s.price,
        type: s.type,
        category: s.category,
        description_ar: s.description_ar,
        includes: s.includes,
        pricing_unit_ar: s.type === 'meter' ? 'لكل متر مربع' : s.type === 'fixed' ? 'سعر ثابت للقطعة/الطقم' : 'بعد المعاينة'
      }))
    };

    res.json(payload);
  } catch (error: any) {
    console.error('Error in /info endpoint:', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// -------------------------------------------------------------
// 2. Bookings & Calendar Sync API for External WhatsApp Agent
// -------------------------------------------------------------
apiRouter.get('/external/brands/:brand/bookings', async (req: Request, res: Response) => {
  try {
    const { date, status, limit: queryLimit } = req.query;

    const bookingsCollection = collection(db, 'bookings');
    let q = query(bookingsCollection, orderBy('timestamp', 'desc'), limit(Number(queryLimit) || 100));

    const snapshot = await getDocs(q);
    let bookings: Booking[] = [];
    snapshot.forEach(docSnap => {
      bookings.push({ ...docSnap.data() } as Booking);
    });

    if (date && typeof date === 'string') {
      bookings = bookings.filter(b => b.date === date);
    }

    if (status && typeof status === 'string' && status !== 'all') {
      bookings = bookings.filter(b => b.status === status);
    }

    // Prepare calendar summary of busy slots
    const calendarBusySlots = bookings
      .filter(b => b.status !== 'cancelled')
      .map(b => ({
        bookingId: b.bookingId,
        date: b.date,
        time: b.time,
        customerName: b.customerName,
        phone: b.phone ? b.phone.slice(0, 4) + '***' + b.phone.slice(-3) : '',
        status: b.status,
        servicesCount: b.services?.length || 0
      }));

    res.json({
      status: 'success',
      totalCount: bookings.length,
      calendarBusySlots,
      bookings: bookings.map(b => ({
        bookingId: b.bookingId,
        customerName: b.customerName,
        phone: b.phone,
        date: b.date,
        time: b.time,
        status: b.status,
        paymentMethod: b.paymentMethod,
        basePrice: b.basePrice,
        discountAmount: b.discountAmount,
        finalPrice: b.finalPrice,
        advancePayment: b.advancePayment,
        address: b.address,
        services: b.services?.map(s => ({
          name_ar: s.name_ar,
          quantity: s.quantity,
          price: s.price,
          totalPrice: s.totalPrice
        })),
        notes: b.notes,
        timestamp: b.timestamp
      }))
    });
  } catch (error: any) {
    console.error('Error fetching external bookings:', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// -------------------------------------------------------------
// 3. Webhook Receiver for WhatsApp Agent Bookings & Instant Ping
// -------------------------------------------------------------
apiRouter.post(['/bookings/webhook', '/external/brands/:brand/bookings'], async (req: Request, res: Response) => {
  const payload = req.body || {};
  const secretToken = req.headers['x-secret-token'] || req.headers['authorization'] || payload.secret_token || payload.api_key;

  // Check if it's a test ping request
  const isPing = payload.type === 'ping' || payload.action === 'ping' || payload.ping === true || payload.event === 'ping';

  if (isPing) {
    const pingResponse = {
      success: true,
      status: 'connected',
      message: 'تم الاتصال الفوري بنجاح مع سيرفر كلين ماستر (Clean Master Webhook Active & Ready)',
      brand: 'clean_master',
      timestamp: new Date().toISOString()
    };
    await logWebhookDelivery('ping', 'ping', payload, pingResponse);
    return res.status(200).json(pingResponse);
  }

  try {
    // Validate required fields for booking
    const customerName = payload.customerName || payload.name || payload.customer_name;
    const phone = payload.phone || payload.mobile || payload.customer_phone;
    const date = payload.date || payload.booking_date || new Date().toISOString().split('T')[0];
    const time = payload.time || payload.booking_time || '10:00 AM';
    const address = payload.address || payload.location_text || payload.address_text || 'العنوان عبر محادثة واتساب';

    if (!customerName || !phone) {
      const errorResponse = {
        success: false,
        error: 'missing_required_fields',
        message: 'يجب تزويد اسم العميل (customerName) ورقم الهاتف (phone) لإتمام الحجز.'
      };
      await logWebhookDelivery('booking', 'failed', payload, errorResponse);
      return res.status(400).json(errorResponse);
    }

    // Process services and calculate pricing
    let services: SelectedService[] = [];
    if (Array.isArray(payload.services) && payload.services.length > 0) {
      services = payload.services.map((item: any) => {
        const matching = appData.services.find(s => s.id === item.id || s.name_ar === item.name_ar);
        const price = item.price || matching?.price || 0;
        const quantity = Number(item.quantity) || 1;
        return {
          id: item.id || matching?.id || 'custom_service',
          name_ar: item.name_ar || matching?.name_ar || 'خدمة مخصصة',
          price,
          type: item.type || matching?.type || 'fixed',
          category: item.category || matching?.category || 'home_cleaning',
          description_ar: item.description_ar || matching?.description_ar || '',
          icon: item.icon || matching?.icon || 'fas fa-broom',
          includes: item.includes || matching?.includes || [],
          quantity,
          totalPrice: item.totalPrice || (price * quantity)
        } as SelectedService;
      });
    } else {
      // Default fallback service if not specified
      services = [{
        id: 'home_cleaning_deep',
        name_ar: 'تنظيف المنازل العميق 🏠 (حجز واتساب)',
        price: 14,
        type: 'meter',
        category: 'home_cleaning',
        description_ar: 'حجز مؤكد عبر وكيل واتساب',
        icon: 'fas fa-home',
        includes: ['تنظيف شامل', 'تعقيم بالبخار'],
        quantity: Number(payload.area) || 100,
        totalPrice: (Number(payload.area) || 100) * 14
      }];
    }

    const calculatedBasePrice = services.reduce((sum, s) => sum + (s.totalPrice || 0), 0);
    const basePrice = Number(payload.basePrice) || calculatedBasePrice;

    // Payment & Discount Logic:
    // 10% discount applies if payment is electronic and 25% deposit is made
    const paymentMethod: 'electronic' | 'cash' = (payload.paymentMethod === 'electronic' || payload.payment_method === 'electronic' || Number(payload.advancePayment) > 0) ? 'electronic' : 'cash';

    let discountAmount = 0;
    let finalPrice = basePrice;
    let advancePayment = 0;

    if (paymentMethod === 'electronic') {
      discountAmount = payload.discountAmount !== undefined 
        ? Number(payload.discountAmount) 
        : Math.round(basePrice * 0.10); // 10% discount
      
      finalPrice = payload.finalPrice !== undefined 
        ? Number(payload.finalPrice) 
        : (basePrice - discountAmount);

      advancePayment = payload.advancePayment !== undefined 
        ? Number(payload.advancePayment) 
        : Math.round(finalPrice * 0.25); // 25% advance deposit
    } else {
      discountAmount = 0;
      finalPrice = basePrice;
      advancePayment = 0;
    }

    const bookingId = payload.bookingId || generateBookingId('WA');

    const newBooking: Booking = {
      bookingId,
      customerName,
      phone,
      email: payload.email || '',
      address,
      date,
      time,
      services,
      basePrice,
      discountAmount,
      finalPrice,
      advancePayment,
      paymentMethod,
      notes: payload.notes || 'تم تأكيد الحجز بواسطة وكيل واتساب الذكي (WhatsApp AI Agent)',
      location: payload.location ? {
        latitude: payload.location.latitude || 0,
        longitude: payload.location.longitude || 0,
        url: payload.location.url || (payload.location.latitude ? `https://maps.google.com/?q=${payload.location.latitude},${payload.location.longitude}` : ''),
        accuracy: payload.location.accuracy || 0
      } : null,
      photos: payload.photos || [],
      paymentProof: payload.paymentProof ? {
        url: typeof payload.paymentProof === 'string' ? payload.paymentProof : payload.paymentProof.url,
        thumb: typeof payload.paymentProof === 'string' ? payload.paymentProof : (payload.paymentProof.thumb || payload.paymentProof.url),
        title: 'إيصال دفع عربون واتساب',
        delete_url: ''
      } : null,
      status: (payload.status as BookingStatus) || 'new',
      timestamp: new Date().toISOString()
    };

    // Save directly to Firestore bookings collection
    await addDoc(collection(db, 'bookings'), JSON.parse(JSON.stringify(newBooking)));

    const successResponse = {
      success: true,
      message: 'تم استقبال وتأكيد الحجز بنجاح في تقويم وجدول كلين ماستر',
      bookingId: newBooking.bookingId,
      booking: {
        bookingId: newBooking.bookingId,
        customerName: newBooking.customerName,
        phone: newBooking.phone,
        date: newBooking.date,
        time: newBooking.time,
        status: newBooking.status,
        basePrice: newBooking.basePrice,
        discountAmount: newBooking.discountAmount,
        finalPrice: newBooking.finalPrice,
        advancePayment: newBooking.advancePayment,
        remainingBalance: newBooking.finalPrice - newBooking.advancePayment,
        paymentMethod: newBooking.paymentMethod,
        servicesCount: newBooking.services.length
      },
      admin_alert: {
        phone: appData.company_info.phone,
        message: `🔔 إشعار كلين ماستر - حجز جديد:\n- العميل: ${newBooking.customerName}\n- الهاتف: ${newBooking.phone}\n- التاريخ: ${newBooking.date} (${newBooking.time})\n- الإجمالي: ${newBooking.finalPrice} ج.م\n- العربون: ${newBooking.advancePayment} ج.م`
      }
    };

    await logWebhookDelivery('booking_created', 'success', payload, successResponse);

    return res.status(201).json(successResponse);
  } catch (error: any) {
    console.error('Webhook execution error:', error);
    const errResponse = {
      success: false,
      error: 'server_error',
      message: 'حدث خطأ أثناء معالجة الحجز: ' + error.message
    };
    await logWebhookDelivery('booking_created', 'failed', payload, errResponse);
    return res.status(500).json(errResponse);
  }
});

// Direct test ping endpoint for quick UI testing
apiRouter.all(['/bookings/webhook/ping', '/webhook/ping'], async (req: Request, res: Response) => {
  const pingResponse = {
    success: true,
    status: 'connected',
    message: 'تم الاتصال الفوري بنجاح مع سيرفر كلين ماستر (Clean Master Webhook Active & Ready)',
    brand: 'clean_master',
    timestamp: new Date().toISOString()
  };
  await logWebhookDelivery('ping', 'ping', req.body || {}, pingResponse);
  res.json(pingResponse);
});

// Outbound message log / forwarder (matching screenshot: POST /api/external/brands/clean_master/send-message)
apiRouter.post('/external/brands/:brand/send-message', async (req: Request, res: Response) => {
  const { phone, message, bookingId } = req.body;
  res.json({
    success: true,
    message: 'تم استقبال طلب إرسال رسالة الواتساب',
    phone,
    timestamp: new Date().toISOString()
  });
});

// Webhook settings & API Key management
apiRouter.get('/integrations/settings', async (_req: Request, res: Response) => {
  try {
    const docRef = doc(db, 'integration_settings', 'main');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      res.json({ success: true, settings: docSnap.data() });
    } else {
      res.json({
        success: true,
        settings: {
          brandApiKey: DEFAULT_BRAND_API_KEY,
          secretToken: DEFAULT_SECRET_TOKEN,
          webhookEndpoint: '/api/bookings/webhook',
          autoConfirm: true
        }
      });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

apiRouter.post('/integrations/settings', async (req: Request, res: Response) => {
  try {
    const docRef = doc(db, 'integration_settings', 'main');
    await setDoc(docRef, {
      ...req.body,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    res.json({ success: true, message: 'تم حفظ إعدادات الربط بنجاح' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Webhook delivery logs
apiRouter.get('/integrations/logs', async (req: Request, res: Response) => {
  try {
    const logsCol = collection(db, 'webhook_logs');
    const q = query(logsCol, orderBy('timestamp', 'desc'), limit(50));
    const snap = await getDocs(q);
    const logs: any[] = [];
    snap.forEach(d => logs.push({ id: d.id, ...d.data() }));
    res.json({ success: true, logs });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------------
// 5. Gemini Chatbot Endpoint with Multi-Model Fallback
// -------------------------------------------------------------
const GEMINI_MODELS_CASCADE = [
  'gemini-3.8-flash',
  'gemini-flash-latest',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash'
];

apiRouter.get('/chat/models', (_req: Request, res: Response) => {
  res.json({
    success: true,
    models: GEMINI_MODELS_CASCADE,
    defaultModel: 'gemini-3.8-flash'
  });
});

apiRouter.post('/chat', async (req: Request, res: Response) => {
  try {
    const { contents, systemInstruction, tools, preferredModel } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.VITE_GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: 'missing_api_key',
        message: 'مفتاح Gemini API غير متاح في بيئة السيرفر'
      });
    }

    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const modelsToTry = [...GEMINI_MODELS_CASCADE];
    if (preferredModel && modelsToTry.includes(preferredModel)) {
      const idx = modelsToTry.indexOf(preferredModel);
      modelsToTry.splice(idx, 1);
      modelsToTry.unshift(preferredModel);
    }

    let lastError: any = null;
    let successfulModel = '';
    let fallbackOccurred = false;
    let generateResponse: any = null;

    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      try {
        console.log(`[Server Gemini Chat] Trying model ${model} (attempt ${i + 1}/${modelsToTry.length})`);
        generateResponse = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            tools: tools && tools.length > 0 ? tools : undefined
          }
        });
        successfulModel = model;
        fallbackOccurred = (i > 0);
        console.log(`[Server Gemini Chat] Success with model: ${model}`);
        break;
      } catch (err: any) {
        console.warn(`[Server Gemini Chat] Model ${model} failed:`, err?.message || err);
        lastError = err;
      }
    }

    if (!generateResponse) {
      return res.status(502).json({
        success: false,
        error: 'all_models_failed',
        message: lastError?.message || 'جميع نماذج Gemini في قائمة الفالباك لم تستجب'
      });
    }

    return res.status(200).json({
      success: true,
      modelUsed: successfulModel,
      fallbackOccurred,
      text: generateResponse.text || '',
      content: generateResponse.candidates?.[0]?.content
    });
  } catch (error: any) {
    console.error('Error in /api/chat:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'خطأ غير متوقع في خادم المحادثة'
    });
  }
});

