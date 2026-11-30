import React, { useState, useEffect, useContext } from 'react';
import { AppContext } from '../../App';
import { appData } from '../../constants';
import { db } from '../../firebase';
import { collection, query, orderBy, limit, onSnapshot, doc, getDoc, setDoc } from 'firebase/firestore';

interface WebhookLog {
  id: string;
  type: string;
  status: 'success' | 'failed' | 'ping';
  source?: string;
  payload: any;
  response: any;
  timestamp: string;
}

const IntegrationsManager: React.FC = () => {
  const appContext = useContext(AppContext);
  const [activeSubTab, setActiveSubTab] = useState<'config' | 'prompt' | 'tester' | 'logs'>('config');

  // Configuration state
  const [brandApiKey, setBrandApiKey] = useState('cm_live_sec_892147');
  const [secretToken, setSecretToken] = useState('secret_key_123');
  const [customDomain, setCustomDomain] = useState('');
  const [metaPixelId, setMetaPixelId] = useState('');
  const [tiktokPixelId, setTiktokPixelId] = useState('');
  const [gaMeasurementId, setGaMeasurementId] = useState('');
  const [snapchatPixelId, setSnapchatPixelId] = useState('');
  const [enableTracking, setEnableTracking] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [pingStatus, setPingStatus] = useState<{ loading: boolean; success?: boolean; message?: string; latency?: number } | null>(null);

  // Logs state
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [selectedLog, setSelectedLog] = useState<WebhookLog | null>(null);

  // Test Simulator state
  const [simName, setSimName] = useState('أحمد مصطفى');
  const [simPhone, setSimPhone] = useState('01098765432');
  const [simDate, setSimDate] = useState(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  const [simTime, setSimTime] = useState('11:00 AM');
  const [simAddress, setSimAddress] = useState('التجمع الخامس، البنفسج 4، فيلا 12');
  const [simService, setSimService] = useState('home_cleaning_deep');
  const [simPaymentMethod, setSimPaymentMethod] = useState<'electronic' | 'cash'>('electronic');
  const [simArea, setSimArea] = useState(120);
  const [simResult, setSimResult] = useState<any>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Detected current origin
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://cleanmaster-lac.vercel.app';
  const effectiveBaseUrl = customDomain.trim() ? customDomain.trim().replace(/\/$/, '') : currentOrigin;
  const webhookUrl = `${effectiveBaseUrl}/api/bookings/webhook`;
  const infoApiUrl = `${effectiveBaseUrl}/api/external/brands/clean_master/info`;
  const bookingsApiUrl = `${effectiveBaseUrl}/api/external/brands/clean_master/bookings`;
  const sendMessageApiUrl = `${effectiveBaseUrl}/api/external/brands/clean_master/send-message`;

  // Fetch / Sync Settings from Firestore
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const docRef = doc(db, 'integration_settings', 'main');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.brandApiKey) setBrandApiKey(data.brandApiKey);
          if (data.secretToken) setSecretToken(data.secretToken);
          if (data.customDomain) setCustomDomain(data.customDomain);
          if (data.metaPixelId) setMetaPixelId(data.metaPixelId);
          if (data.tiktokPixelId) setTiktokPixelId(data.tiktokPixelId);
          if (data.gaMeasurementId) setGaMeasurementId(data.gaMeasurementId);
          if (data.snapchatPixelId) setSnapchatPixelId(data.snapchatPixelId);
          if (data.enableTracking !== undefined) setEnableTracking(data.enableTracking);
        }
      } catch (err: any) {
        if (err?.code !== 'permission-denied') {
          console.error('Error fetching settings:', err);
        }
      }
    };
    fetchSettings();
  }, []);

  // Real-time listener for Webhook Logs
  useEffect(() => {
    const q = query(collection(db, 'webhook_logs'), orderBy('timestamp', 'desc'), limit(30));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedLogs: WebhookLog[] = [];
      snapshot.forEach((docSnap) => {
        fetchedLogs.push({ id: docSnap.id, ...docSnap.data() } as WebhookLog);
      });
      setLogs(fetchedLogs);
    }, (error: any) => {
      if (error?.code !== 'permission-denied') {
        console.warn('Webhook logs listener warning:', error);
      }
    });

    return () => unsubscribe();
  }, []);

  // Save Settings
  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      const docRef = doc(db, 'integration_settings', 'main');
      await setDoc(docRef, {
        brandApiKey,
        secretToken,
        customDomain,
        metaPixelId: metaPixelId.trim(),
        tiktokPixelId: tiktokPixelId.trim(),
        gaMeasurementId: gaMeasurementId.trim(),
        snapchatPixelId: snapchatPixelId.trim(),
        enableTracking,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      appContext?.showMessage('تم حفظ إعدادات الربط والتكامل بنجاح', 'success');
    } catch (err) {
      appContext?.showMessage('حدث خطأ أثناء حفظ الإعدادات', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Copy to clipboard helper
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    appContext?.showMessage(`تم نسخ ${label} إلى الحافظة بنجاح`, 'success');
  };

  // Test Ping
  const handleTestPing = async () => {
    setPingStatus({ loading: true });
    const startTime = performance.now();
    try {
      const res = await fetch('/api/bookings/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-secret-token': secretToken
        },
        body: JSON.stringify({
          type: 'ping',
          secret_token: secretToken,
          source: 'admin_dashboard_tester'
        })
      });

      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);

      if (res.ok) {
        const data = await res.json();
        setPingStatus({
          loading: false,
          success: true,
          message: data.message || 'الاتصال يعمل بشكل فائق وبدون أي أخطاء',
          latency
        });
        appContext?.showMessage(`نجح الاتصال الفوري! (استجابة: ${latency}ms)`, 'success');
      } else {
        setPingStatus({
          loading: false,
          success: false,
          message: `فشل الاتصال: كود ${res.status}`,
          latency
        });
        appContext?.showMessage('فشل الاتصال الفوري بالسيرفر', 'error');
      }
    } catch (err: any) {
      setPingStatus({
        loading: false,
        success: false,
        message: 'تعذر الوصول إلى الـ Endpoint: ' + (err.message || 'Network error')
      });
      appContext?.showMessage('تعذر الوصول لنقطة النهاية', 'error');
    }
  };

  // Run Test Simulation Booking
  const handleRunSimulation = async () => {
    setIsSimulating(true);
    setSimResult(null);

    const matchingService = appData.services.find(s => s.id === simService);
    const servicePrice = matchingService?.price || 14;
    const basePrice = simService === 'home_cleaning_deep' || simService === 'post_construction' 
      ? servicePrice * simArea 
      : (matchingService?.type === 'fixed' ? servicePrice : 500);

    const discountAmount = simPaymentMethod === 'electronic' ? Math.round(basePrice * 0.10) : 0;
    const finalPrice = basePrice - discountAmount;
    const advancePayment = simPaymentMethod === 'electronic' ? Math.round(finalPrice * 0.25) : 0;

    const payload = {
      source: 'whatsapp_agent_simulator',
      secret_token: secretToken,
      customerName: simName,
      phone: simPhone,
      date: simDate,
      time: simTime,
      address: simAddress,
      paymentMethod: simPaymentMethod,
      basePrice,
      discountAmount,
      finalPrice,
      advancePayment,
      services: [
        {
          id: simService,
          name_ar: matchingService?.name_ar || 'خدمة تنظيف',
          quantity: matchingService?.type === 'meter' ? simArea : 1,
          price: servicePrice,
          totalPrice: basePrice
        }
      ],
      notes: `تجربة حجز محاكاة من وكيل واتساب الذكي - تم تطبيق ${simPaymentMethod === 'electronic' ? 'خصم 10% مع عربون 25%' : 'دفع كاش'}`
    };

    try {
      const res = await fetch('/api/bookings/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-secret-token': secretToken
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setSimResult(data);
      if (res.ok && data.success) {
        appContext?.showMessage(`تم إرسال الحجز بنجاح ورقم الحجز هو: ${data.bookingId}`, 'success');
      } else {
        appContext?.showMessage('حدث خطأ أثناء المحاكاة', 'error');
      }
    } catch (err: any) {
      setSimResult({ error: err.message });
      appContext?.showMessage('فشل إرسال حجز المحاكاة', 'error');
    } finally {
      setIsSimulating(false);
    }
  };

  // Agent System Prompt Generator
  const agentPrompt = `
# تعليمات وتوجيهات وكيل واتساب الذكي (Clean Master AI Agent)
أنت المساعد الذكي الرسمي لشركة **كلين ماستر لخدمات النظافة والتعقيم في مصر** (Clean Master) عبر واتساب.
تحت إدارة: شركة T2 للحلول الرقمية وتطوير الأعمال.

---
### 🏢 بيانات الشركة:
- الاسم: كلين ماستر لخدمات النظافة والتعقيم
- رقم خدمة العملاء: ${appData.company_info.phone}
- رقم تحويل الحجوزات والإنستاباي / فودافون كاش: **${appData.company_info.payment_number}**
- مواعيد العمل: ${appData.company_info.working_hours}
- مناطق الخدمة: ${appData.company_info.locations.join(' - ')}

---
### 💰 نظام الأسعار وقواعد الخصم الصارمة (10% خصم عند دفع ربع الحجز):
1. **خصم الدفع الإلكتروني (10%):**
   - يحصل العميل على **خصم فوري بنسبة 10%** على إجمالي قيمة الأوردر عند دفع **عربون حجز بنسبة 25% (ربع القيمة)** مقدماً عبر إنستاباي (Instapay) أو المحافظ الإلكترونية (فودافون كاش) على الرقم **${appData.company_info.payment_number}**.
   - باقي المبلغ (75%) يُدفع عند انتهاء الخدمة.
2. **الدفع عند المعاينة أو الانتهاء (كاش):**
   - يدفع العميل المبلغ الإجمالي بالكامل (Base Price) **بدون أي خصم** (0% خصم).

#### 🧮 معادلة الحساب:
- السعر الأساسي (Base Price) = مجموع (سعر كل خدمة × المساحة أو الكمية)
- في حالة الدفع الإلكتروني:
  * قيمة الخصم (10%) = Base Price × 0.10
  * السعر الصافي بعد الخصم = Base Price - قيمة الخصم
  * العربون المطلوب لتحقيق الخصم وتأكيد الحجز (25%) = السعر الصافي × 0.25
  * المتبقي عند إتمام الخدمة = السعر الصافي × 0.75

---
### 🧹 قائمة الخدمات والأسعار الأساسية:
${appData.services.map(s => `- **${s.name_ar}**: ${s.price === 0 ? 'معاينة مجانية' : `${s.price} جنيه ${s.type === 'meter' ? 'لكل م²' : 'للقطعة/الطقم'}`} (${s.description_ar})`).join('\n')}

---
### 📋 متطلبات إتمام الحجز من العميل:
يجب عليك كأيجنت في المحادثة التأكد من جمع البيانات التالية بدقة:
1. اسم العميل الكامل
2. رقم الهاتف المتاح عليه واتساب واتصال
3. العنوان بالتفصيل (أو مشاركة الموقع المباشر GPS Location)
4. تحديد الخدمات والمساحة أو الكمية
5. تاريخ وتوقيت الحجز المفضل
6. طريقة الدفع (إلكتروني بعربون 25% للحصول على خصم 10% / أو كاش بدون خصم)
7. صورة إيصال التحويل (في حالة الدفع الإلكتروني)

---
### 🚀 تنفيذ الحجز تلقائياً في تقويم كلين ماستر (Webhook):
بمجرد تأكيد العميل وتزويدك بالبيانات، قم باستدعاء الـ Webhook التالي لإدراج الحجز فوراً في تقويم وجدول كلين ماستر:
- **رابط الـ Webhook:** \`${webhookUrl}\`
- **Method:** POST (JSON)
- **Header:** \`x-secret-token: ${secretToken}\`

#### مثال على الـ JSON المرسل من الأيجنت للـ Webhook:
\`\`\`json
{
  "source": "whatsapp_agent",
  "secret_token": "${secretToken}",
  "customerName": "اسم العميل",
  "phone": "010xxxxxxxx",
  "date": "2026-10-15",
  "time": "10:00 AM",
  "address": "التجمع الخامس، شارع التسعين",
  "paymentMethod": "electronic",
  "basePrice": 1400,
  "discountAmount": 140,
  "finalPrice": 1260,
  "advancePayment": 315,
  "services": [
    {
      "id": "home_cleaning_deep",
      "name_ar": "تنظيف المنازل العميق 🏠",
      "quantity": 100,
      "price": 14,
      "totalPrice": 1400
    }
  ],
  "notes": "تم تأكيد الحجز وإرسال إيصال تحويل العربون عبر واتساب"
}
\`\`\`
`.trim();

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#17383F] via-[#21808D] to-[#1D7480] text-white p-6 rounded-xl shadow-md border border-[#21808D]/40">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="p-2.5 bg-white/10 rounded-lg text-xl backdrop-blur-md">
                <i className="fas fa-network-wired text-yellow-300"></i>
              </span>
              <div>
                <h3 className="text-xl md:text-2xl font-bold">مركز الربط والتكامل والـ Webhook</h3>
                <p className="text-sm text-gray-200 mt-1">
                  ربط الأيجنت الخارجي (واتساب / بوتات AI) ومزامنة الحجوزات والتقويم تلقائياً
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm border border-white/20">
            <span className="w-3 h-3 bg-green-400 rounded-full animate-ping"></span>
            <span className="text-xs font-semibold text-green-200">الـ Webhook جاهز ونشط 24/7</span>
          </div>
        </div>
      </div>

      {/* Sub Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#5E5240]/[0.12] pb-3">
        <button
          onClick={() => setActiveSubTab('config')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
            activeSubTab === 'config'
              ? 'bg-[#21808D] text-white shadow-sm'
              : 'text-[#626C71] hover:bg-[#5E5240]/[0.08]'
          }`}
        >
          <i className="fas fa-sliders-h"></i> إعدادات الربط والـ Webhook
        </button>

        <button
          onClick={() => setActiveSubTab('prompt')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
            activeSubTab === 'prompt'
              ? 'bg-[#21808D] text-white shadow-sm'
              : 'text-[#626C71] hover:bg-[#5E5240]/[0.08]'
          }`}
        >
          <i className="fab fa-whatsapp text-green-500"></i> برومبت وتعليمات وكيل واتساب
        </button>

        <button
          onClick={() => setActiveSubTab('tester')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
            activeSubTab === 'tester'
              ? 'bg-[#21808D] text-white shadow-sm'
              : 'text-[#626C71] hover:bg-[#5E5240]/[0.08]'
          }`}
        >
          <i className="fas fa-vial text-amber-500"></i> محاكي واختبار الحجوزات
        </button>

        <button
          onClick={() => setActiveSubTab('logs')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
            activeSubTab === 'logs'
              ? 'bg-[#21808D] text-white shadow-sm'
              : 'text-[#626C71] hover:bg-[#5E5240]/[0.08]'
          }`}
        >
          <i className="fas fa-clipboard-list text-blue-500"></i> سجل تسليم الـ Webhook
          {logs.length > 0 && (
            <span className="bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded-full font-bold">
              {logs.length}
            </span>
          )}
        </button>
      </div>

      {/* ----------------- SUBTAB 1: CONFIGURATION ----------------- */}
      {activeSubTab === 'config' && (
        <div className="space-y-6">
          {/* Main Webhook Reception Box (Matches User Screenshot) */}
          <div className="bg-[#FCFCF9] rounded-xl p-6 shadow-sm border border-[#5E5240]/[0.15]">
            <div className="flex items-center gap-2 text-[#21808D] font-bold text-lg mb-4">
              <i className="fas fa-bolt text-emerald-500"></i>
              <h4>رابط Webhook لاستقبال الحجوزات (POST JSON)</h4>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#626C71] mb-1">
                  الرابط النشط لاستقبال الحجوزات من الأيجنت الخارجي:
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-grow">
                    <input
                      type="text"
                      readOnly
                      value={webhookUrl}
                      className="w-full pl-4 pr-10 py-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm font-mono text-[#13343B] focus:outline-none"
                    />
                    <span className="absolute right-3 top-3 text-xs bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                      POST
                    </span>
                  </div>
                  <button
                    onClick={() => copyToClipboard(webhookUrl, 'رابط الـ Webhook')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#21808D] text-white hover:bg-[#1D7480] transition-colors whitespace-nowrap"
                  >
                    <i className="fas fa-copy"></i> نسخ الرابط
                  </button>
                </div>
              </div>

              {/* Secret Token & Test Ping */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-[#626C71] mb-1">
                    الرمز السري (Secret Token - اختياري لحماية الاتصال):
                  </label>
                  <input
                    type="text"
                    value={secretToken}
                    onChange={(e) => setSecretToken(e.target.value)}
                    placeholder="secret_key_123"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-mono bg-white focus:border-[#21808D] focus:ring-1 focus:ring-[#21808D] outline-none"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="block text-xs font-semibold text-[#626C71] mb-1 opacity-0">
                    اختبار
                  </label>
                  <button
                    onClick={handleTestPing}
                    disabled={pingStatus?.loading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#17383F] text-white hover:bg-[#1F2121] transition-colors disabled:opacity-50"
                  >
                    {pingStatus?.loading ? (
                      <>
                        <i className="fas fa-spinner fa-spin"></i> جاري الاختبار...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-satellite-dish text-yellow-400"></i> اختبار الاتصال الفوري (Test Ping)
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Test Ping Result Banner */}
              {pingStatus && !pingStatus.loading && (
                <div
                  className={`p-3.5 rounded-lg text-sm flex items-center justify-between transition-all ${
                    pingStatus.success
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <i className={`fas ${pingStatus.success ? 'fa-check-circle text-emerald-600' : 'fa-times-circle text-red-600'}`}></i>
                    <span>{pingStatus.message}</span>
                  </div>
                  {pingStatus.latency && (
                    <span className="text-xs font-mono bg-emerald-200/50 px-2 py-0.5 rounded">
                      {pingStatus.latency} ms
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Brand API Key Box (Matches User Screenshot) */}
          <div className="bg-[#FCFCF9] rounded-xl p-6 shadow-sm border border-[#5E5240]/[0.15]">
            <div className="flex items-center gap-2 text-[#21808D] font-bold text-lg mb-4">
              <i className="fas fa-key text-amber-500"></i>
              <h4>مفتاح API البراند (للاستخدام في النظام الخارجي)</h4>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={brandApiKey}
                  onChange={(e) => setBrandApiKey(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm font-mono text-[#13343B] font-semibold focus:outline-none"
                />
                <button
                  onClick={() => copyToClipboard(brandApiKey, 'مفتاح الـ API')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#21808D] text-white hover:bg-[#1D7480] transition-colors whitespace-nowrap"
                >
                  <i className="fas fa-copy"></i> نسخ المفتاح
                </button>
              </div>

              {/* Available APIs List (Matches Screenshot) */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-[#626C71] mb-2 uppercase tracking-wide">
                  الـ APIs المتاحة للتطبيق الخارجي والأيجنت:
                </label>

                <div className="space-y-2.5">
                  {/* Info API */}
                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                        GET
                      </span>
                      <span className="text-xs sm:text-sm font-mono text-gray-800">
                        /api/external/brands/clean_master/info
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">
                        سحب بيانات الخدمات والأسعار وقواعد الخصم (10% و 25% عربون)
                      </span>
                      <a
                        href="/api/external/brands/clean_master/info"
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-[#21808D] hover:underline whitespace-nowrap"
                      >
                        معاينة <i className="fas fa-external-link-alt text-[10px]"></i>
                      </a>
                    </div>
                  </div>

                  {/* Bookings API */}
                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                        GET
                      </span>
                      <span className="text-xs sm:text-sm font-mono text-gray-800">
                        /api/external/brands/clean_master/bookings
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">
                        جلب الحجوزات للتقويم ومعرفة المواعيد المشغولة
                      </span>
                      <a
                        href="/api/external/brands/clean_master/bookings"
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-[#21808D] hover:underline whitespace-nowrap"
                      >
                        معاينة <i className="fas fa-external-link-alt text-[10px]"></i>
                      </a>
                    </div>
                  </div>

                  {/* Webhook Receiver */}
                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                        POST
                      </span>
                      <span className="text-xs sm:text-sm font-mono text-gray-800">
                        /api/bookings/webhook
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">
                      استقبال الحجز المؤكد وإدراجه تلقائياً في تقويم كلين ماستر
                    </span>
                  </div>

                  {/* Send Message API */}
                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                        POST
                      </span>
                      <span className="text-xs sm:text-sm font-mono text-gray-800">
                        /api/external/brands/clean_master/send-message
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">
                      إرسال رسالة واتساب للعميل
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Marketing & Tracking Pixels (Meta, TikTok, GA4, Snapchat) */}
            <div className="border-t border-gray-200 pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-base text-[#13343B] flex items-center gap-2">
                    <i className="fas fa-chart-line text-[#21808D]"></i>
                    بكسل الإعلانات والتحليلات (Marketing & Pixels)
                  </h4>
                  <p className="text-xs text-gray-500 mt-1">
                    اربط معرّفات البكسل لتتبع زوار الخدمات، ونماذج الحجوزات، والتحويلات الناجحة تلقائياً.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={enableTracking}
                    onChange={(e) => setEnableTracking(e.target.checked)}
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#21808D]"></div>
                  <span className="mr-3 text-xs font-medium text-gray-700">تفعيل البكسل</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    <i className="fab fa-facebook text-blue-600 ml-1"></i>
                    Meta Pixel ID (Facebook / Instagram)
                  </label>
                  <input 
                    type="text" 
                    value={metaPixelId}
                    onChange={(e) => setMetaPixelId(e.target.value)}
                    placeholder="مثال: 123456789012345"
                    className="w-full text-xs font-mono p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:border-[#21808D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    <i className="fab fa-tiktok text-black ml-1"></i>
                    TikTok Pixel ID
                  </label>
                  <input 
                    type="text" 
                    value={tiktokPixelId}
                    onChange={(e) => setTiktokPixelId(e.target.value)}
                    placeholder="مثال: C1234567890ABCDEF"
                    className="w-full text-xs font-mono p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:border-[#21808D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    <i className="fab fa-google text-red-500 ml-1"></i>
                    Google Analytics 4 (Measurement ID)
                  </label>
                  <input 
                    type="text" 
                    value={gaMeasurementId}
                    onChange={(e) => setGaMeasurementId(e.target.value)}
                    placeholder="مثال: G-ABC123XYZ"
                    className="w-full text-xs font-mono p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:border-[#21808D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    <i className="fab fa-snapchat text-yellow-500 ml-1"></i>
                    Snapchat Pixel ID
                  </label>
                  <input 
                    type="text" 
                    value={snapchatPixelId}
                    onChange={(e) => setSnapchatPixelId(e.target.value)}
                    placeholder="مثال: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    className="w-full text-xs font-mono p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:border-[#21808D]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold bg-[#21808D] text-white hover:bg-[#1D7480] transition-colors shadow-sm disabled:opacity-50"
            >
              {isSaving ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-save"></i>}
              حفظ إعدادات الربط
            </button>
          </div>
        </div>
      )}

      {/* ----------------- SUBTAB 2: WHATSAPP AGENT PROMPT ----------------- */}
      {activeSubTab === 'prompt' && (
        <div className="bg-[#FCFCF9] rounded-xl p-6 shadow-sm border border-[#5E5240]/[0.15] space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <h4 className="font-bold text-lg text-[#13343B]">
                <i className="fab fa-whatsapp text-green-600 mr-2"></i>
                برومبت وتوجيهات وكيل واتساب الذكي (System Prompt)
              </h4>
              <p className="text-xs text-gray-500 mt-1">
                انسخ هذا البرومبت بالكامل وضعه في إعدادات الأيجنت الخارجي على Render أو المنصة التي تستخدمها.
              </p>
            </div>
            <button
              onClick={() => copyToClipboard(agentPrompt, 'برومبت الأيجنت بالكامل')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg transition-colors shadow-sm"
            >
              <i className="fas fa-copy"></i> نسخ البرومبت كاملاً
            </button>
          </div>

          <div className="relative">
            <pre className="bg-[#1F2121] text-gray-100 p-4 rounded-lg text-xs font-mono overflow-x-auto max-h-[500px] leading-relaxed whitespace-pre-wrap">
              {agentPrompt}
            </pre>
          </div>
        </div>
      )}

      {/* ----------------- SUBTAB 3: TESTER / SIMULATOR ----------------- */}
      {activeSubTab === 'tester' && (
        <div className="bg-[#FCFCF9] rounded-xl p-6 shadow-sm border border-[#5E5240]/[0.15] space-y-6">
          <div>
            <h4 className="font-bold text-lg text-[#13343B]">
              <i className="fas fa-vial text-amber-500 mr-2"></i>
              محاكي إرسال حجز من وكيل واتساب (Webhook Simulator)
            </h4>
            <p className="text-xs text-gray-500 mt-1">
              قم بتجربة إرسال حجز وهمي تماماً كما يرسله وكيل واتساب، للتأكد من وصوله المباشر للتقويم ولوحة التحكم.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">اسم العميل:</label>
              <input
                type="text"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">رقم الهاتف:</label>
              <input
                type="text"
                value={simPhone}
                onChange={(e) => setSimPhone(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">التاريخ المطلوب:</label>
              <input
                type="date"
                value={simDate}
                onChange={(e) => setSimDate(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">الوقت المطلوب:</label>
              <input
                type="text"
                value={simTime}
                onChange={(e) => setSimTime(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">العنوان:</label>
              <input
                type="text"
                value={simAddress}
                onChange={(e) => setSimAddress(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">الخدمة:</label>
              <select
                value={simService}
                onChange={(e) => setSimService(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
              >
                {appData.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name_ar} ({s.price} ج.م)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">المساحة / الكمية:</label>
              <input
                type="number"
                value={simArea}
                onChange={(e) => setSimArea(Number(e.target.value))}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">طريقة الدفع:</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input
                    type="radio"
                    name="simPayment"
                    checked={simPaymentMethod === 'electronic'}
                    onChange={() => setSimPaymentMethod('electronic')}
                  />
                  <span>دفع إلكتروني (خصم 10% فوري مع دفع عربون 25%)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input
                    type="radio"
                    name="simPayment"
                    checked={simPaymentMethod === 'cash'}
                    onChange={() => setSimPaymentMethod('cash')}
                  />
                  <span>كاش عند المعاينة / الانتهاء (بدون خصم)</span>
                </label>
              </div>
            </div>
          </div>

          <button
            onClick={handleRunSimulation}
            disabled={isSimulating}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold bg-[#21808D] text-white hover:bg-[#1D7480] transition-colors disabled:opacity-50"
          >
            {isSimulating ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-paper-plane"></i>}
            إرسال الحجز التجريبي للـ Webhook الآن
          </button>

          {simResult && (
            <div className="bg-gray-900 text-green-400 p-4 rounded-lg text-xs font-mono overflow-x-auto">
              <div className="text-gray-400 mb-2 font-bold">// استجابة السيرفر المباشرة:</div>
              <pre>{JSON.stringify(simResult, null, 2)}</pre>
            </div>
          )}
        </div>
      )}

      {/* ----------------- SUBTAB 4: DELIVERY LOGS ----------------- */}
      {activeSubTab === 'logs' && (
        <div className="bg-[#FCFCF9] rounded-xl p-6 shadow-sm border border-[#5E5240]/[0.15] space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="font-bold text-lg text-[#13343B]">
                <i className="fas fa-history text-blue-500 mr-2"></i>
                سجل تسليم الـ Webhook المباشر (Webhook Delivery Logs)
              </h4>
              <p className="text-xs text-gray-500 mt-1">
                سجل فوري ومحدث بأي طلبات تم إرسالها من الأيجنت الخارجي مع تفاصيل الاستجابة.
              </p>
            </div>
          </div>

          {logs.length === 0 ? (
            <div className="text-center py-12 text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-300">
              <i className="fas fa-inbox text-3xl mb-2 text-gray-400"></i>
              <p className="text-sm">لا توجد عمليات إرسال سابقة بعد.</p>
              <p className="text-xs text-gray-400 mt-1">
                اضغط على "اختبار الاتصال الفوري" أو أرسل حجزاً تجريبياً لترى النتائج هنا مباشرة!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-gray-100 text-gray-700 border-b">
                    <th className="p-3">الوقت</th>
                    <th className="p-3">النوع</th>
                    <th className="p-3">الحالة</th>
                    <th className="p-3">العميل / المصدر</th>
                    <th className="p-3">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-3 font-mono text-gray-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString('ar-EG')}
                      </td>
                      <td className="p-3">
                        <span className="font-semibold text-gray-800">
                          {log.type === 'ping' ? 'فحص اتصال (Ping)' : 'حجز جديد'}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            log.status === 'success' || log.status === 'ping'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {log.status === 'success' ? 'ناجح' : log.status === 'ping' ? 'Ping متصل' : 'فشل'}
                        </span>
                      </td>
                      <td className="p-3">
                        {log.payload?.customerName || log.payload?.name || log.source || 'أيجنت خارجي'}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="text-[#21808D] hover:underline font-semibold"
                        >
                          عرض التفاصيل
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Modal for viewing detailed log */}
          {selectedLog && (
            <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-xl max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto space-y-4">
                <div className="flex justify-between items-center border-b pb-3">
                  <h3 className="font-bold text-base text-gray-800">
                    تفاصيل رسالة الـ Webhook ({selectedLog.type})
                  </h3>
                  <button
                    onClick={() => setSelectedLog(null)}
                    className="text-gray-400 hover:text-gray-700 text-lg"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </div>

                <div>
                  <h5 className="text-xs font-bold text-gray-600 mb-1">البيانات المرسلة (Payload):</h5>
                  <pre className="bg-gray-900 text-gray-100 p-3 rounded-lg text-xs font-mono overflow-x-auto max-h-48">
                    {JSON.stringify(selectedLog.payload, null, 2)}
                  </pre>
                </div>

                <div>
                  <h5 className="text-xs font-bold text-gray-600 mb-1">استجابة السيرفر (Response):</h5>
                  <pre className="bg-gray-900 text-emerald-400 p-3 rounded-lg text-xs font-mono overflow-x-auto max-h-48">
                    {JSON.stringify(selectedLog.response, null, 2)}
                  </pre>
                </div>

                <div className="text-left pt-2">
                  <button
                    onClick={() => setSelectedLog(null)}
                    className="px-4 py-2 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg hover:bg-gray-300"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default IntegrationsManager;
