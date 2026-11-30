import React, { useState, useContext } from 'react';
import { setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { appData, DEFAULT_HERO_SECTORS, DEFAULT_CATEGORIES } from '../../constants';
import { AppContext } from '../../App';
import { tenantDoc, applyTenantIdentity, resolveCleanMasterBrandId } from '../../tenantBootstrap';
import { HeroSector, ServiceCategoryItem } from '../../types';
import IntegrationsManager from './IntegrationsManager';

type SettingsTabId = 'identity' | 'payment' | 'coverage' | 'categories' | 'hero' | 'integrations';

const VERTICAL_PRESETS: Record<string, { label: string; slogan: string; desc: string; categories: ServiceCategoryItem[] }> = {
    cleaning_maintenance: {
        label: 'شركة تنظيف وصيانة منازل وشركات',
        slogan: 'خدمات تنظيف بالبخار وتعقيم وصيانة شاملة بأعلى معايير الجودة',
        desc: 'نوفر فرق متخصصة ومعدات حديثة للتنظيف العميق وتعقيم المفروشات والمقرات.',
        categories: DEFAULT_CATEGORIES,
    },
    medical_clinic: {
        label: 'عيادة طبية ومركز تجميل وليزر',
        slogan: 'رعاية طبية وتجميلية متكاملة بأحدث الأجهزة — احجز كشفك أو جلستك أونلاين',
        desc: 'احجز مواعيد الكشف والاستشارات والجلسات العلاجية والتجميلية فوراً مع نخبة الأطباء.',
        categories: [
            { id: 'medical_checkup', name: 'كشف واستشارات طبية 🩺', icon: 'fas fa-stethoscope' },
            { id: 'laser_beauty', name: 'جلسات ليزر وتجميل ✨', icon: 'fas fa-spa' },
            { id: 'dental_care', name: 'أسنان وتقويم وزراعة 🦷', icon: 'fas fa-tooth' },
            { id: 'followup', name: 'متابعة وإعادة كشف 📋', icon: 'fas fa-notes-medical' },
        ],
    },
    consulting_law: {
        label: 'مكتب استشارات ومحاماة وأعمال',
        slogan: 'استشارات قانونية ومالية وتأسيس شركات باحترافية وسرية تامة',
        desc: 'احجز جلستك الاستشارية أونلاين أو بمقر المكتب مع نخبة المستشارين المعتمدين.',
        categories: [
            { id: 'legal_consult', name: 'استشارات قانونية ومحاماة ⚖️', icon: 'fas fa-balance-scale' },
            { id: 'company_setup', name: 'تأسيس شركات وتراخيص 🏢', icon: 'fas fa-building' },
            { id: 'tax_accounting', name: 'مراجعة ضريبية ومحاسبة 🧾', icon: 'fas fa-calculator' },
        ],
    },
    training_center: {
        label: 'مركز تدريب وتعليم وكورسات',
        slogan: 'دورات تدريبية وورش عمل معتمدة أونلاين وحضوري',
        desc: 'سجل الآن في البرامج التدريبية المتخصصة واحصل على متابعة عملية وشهادة معتمدة.',
        categories: [
            { id: 'tech_courses', name: 'كورسات تقنية وبرمجة 💻', icon: 'fas fa-laptop-code' },
            { id: 'business_skills', name: 'إدارة وتسويق ومبيعات 📈', icon: 'fas fa-chart-line' },
            { id: 'languages', name: 'لغات ومحادثة 🗣️', icon: 'fas fa-language' },
        ],
    },
};

const ServiceSettingsStudio: React.FC = () => {
    const appContext = useContext(AppContext);
    const [activeSubTab, setActiveSubTab] = useState<SettingsTabId>('identity');
    const [isSaving, setIsSaving] = useState(false);

    // Tab 1: Identity & Legal
    const [serviceVertical, setServiceVertical] = useState<string>('cleaning_maintenance');
    const [nameAr, setNameAr] = useState(appData.company_info.name_ar || 'كلين ماستر');
    const [nameEn, setNameEn] = useState(appData.company_info.name_en || 'Clean Master');
    const [slogan, setSlogan] = useState(appData.company_info.slogan || '');
    const [descriptionAr, setDescriptionAr] = useState(appData.company_info.description_ar || '');
    const [logoUrl, setLogoUrl] = useState(appData.company_info.logoUrl || '');
    const [phone, setPhone] = useState(appData.company_info.phone || '');
    const [whatsapp, setWhatsapp] = useState(appData.company_info.whatsapp || '');
    const [email, setEmail] = useState(appData.company_info.email || '');
    const [workingHours, setWorkingHours] = useState(appData.company_info.working_hours || '');
    const [commercialRegister, setCommercialRegister] = useState(appData.company_info.commercialRegister || '');
    const [taxCardNumber, setTaxCardNumber] = useState(appData.company_info.taxCardNumber || '');
    const [primaryColor, setPrimaryColor] = useState(
        typeof document !== 'undefined'
            ? getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim() || '#21808D'
            : '#21808D'
    );

    // Tab 2: Payment & Deposit
    const [enableCash, setEnableCash] = useState(appData.config.enableCash !== false);
    const [advancePaymentPct, setAdvancePaymentPct] = useState<number>(Number(appData.config.advance_payment_percentage ?? 25));
    const [discountPct, setDiscountPct] = useState<number>(Number(appData.config.discount_percentage ?? 10));
    const [instapayNumber, setInstapayNumber] = useState(appData.config.instapayNumber || appData.company_info.payment_number || '');

    // Tab 3: Coverage & Visit Fee
    const [locations, setLocations] = useState<string[]>(appData.company_info.locations || []);
    const [newLocationInput, setNewLocationInput] = useState('');
    const [visitFee, setVisitFee] = useState<number>(Number(appData.config.visitFee ?? 0));

    // Tab 4: Categories
    const [categories, setCategories] = useState<ServiceCategoryItem[]>(
        appData.categories?.length ? appData.categories : DEFAULT_CATEGORIES
    );
    const [newCatName, setNewCatName] = useState('');

    // Tab 5: Hero Sectors
    const [heroSectors, setHeroSectors] = useState<HeroSector[]>(
        appData.heroSectors?.length ? appData.heroSectors : DEFAULT_HERO_SECTORS
    );

    // Tab 6: Security Password Change
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [isUpdatingPass, setIsUpdatingPass] = useState(false);

    const tabs: { id: SettingsTabId; label: string; icon: string }[] = [
        { id: 'identity', label: 'الهوية والبيانات القانونية', icon: 'fas fa-id-card' },
        { id: 'payment', label: 'الدفع والعربون', icon: 'fas fa-credit-card' },
        { id: 'coverage', label: 'مناطق التغطية ورسوم الزيارة', icon: 'fas fa-map-marked-alt' },
        { id: 'categories', label: 'أقسام الخدمات', icon: 'fas fa-layer-group' },
        { id: 'hero', label: 'شرائح العرض (Hero)', icon: 'fas fa-images' },
        { id: 'integrations', label: 'البكسلات والربط والأمان', icon: 'fas fa-shield-alt' },
    ];

    const handleSaveAll = async () => {
        setIsSaving(true);
        try {
            const payload = {
                serviceVertical,
                name_ar: nameAr.trim(),
                name_en: nameEn.trim(),
                name: nameAr.trim(),
                slogan: slogan.trim(),
                description_ar: descriptionAr.trim(),
                logoUrl: logoUrl.trim(),
                phone: phone.trim(),
                whatsapp: whatsapp.trim(),
                email: email.trim(),
                workingHours: workingHours.trim(),
                commercialRegister: commercialRegister.trim(),
                taxCardNumber: taxCardNumber.trim(),
                primaryColor: primaryColor.trim() || '#21808D',
                enableCash,
                advancePaymentPct: Number(advancePaymentPct) || 0,
                discountPct: Number(discountPct) || 0,
                instapayNumber: instapayNumber.trim(),
                locations,
                visitFee: Number(visitFee) || 0,
                categories,
                heroSectors,
                updatedAt: new Date().toISOString(),
            };

            const cleanPayload = JSON.parse(JSON.stringify(payload));
            const slug = resolveCleanMasterBrandId() || 'clean-master';
            try {
                localStorage.setItem(`cm_service_settings_${slug}`, JSON.stringify(cleanPayload));
            } catch {}

            let cloudSaved = false;
            try {
                const sessionRaw = localStorage.getItem(`t2_tenant_session_${slug}`);
                const token = sessionRaw ? JSON.parse(sessionRaw)?.token : '';
                const res = await fetch('/api/tenant-auth?action=save-settings', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    body: JSON.stringify({ brandSlug: slug, adminSession: true, settings: cleanPayload }),
                });
                if (res.ok) cloudSaved = true;
            } catch {}

            try {
                await setDoc(tenantDoc(db, 'service_settings', 'main'), cleanPayload, { merge: true });
                cloudSaved = true;
            } catch {}

            applyTenantIdentity(cleanPayload);
            appContext?.triggerSettingsRefresh();
            appContext?.showMessage(
                cloudSaved
                    ? 'تم حفظ جميع إعدادات المتجر والخدمات وتطبيقها فوراً ✅'
                    : 'تم حفظ الإعدادات وتطبيقها محلياً بنجاح ✅',
                'success'
            );
        } catch (err) {
            console.error('Error saving service_settings:', err);
            appContext?.showMessage('تعذر حفظ الإعدادات', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddLocation = () => {
        const trimmed = newLocationInput.trim();
        if (!trimmed || locations.includes(trimmed)) return;
        setLocations(prev => [...prev, trimmed]);
        setNewLocationInput('');
    };

    const handleAddCategory = () => {
        const trimmed = newCatName.trim();
        if (!trimmed) return;
        const id = `cat_${Date.now().toString(36)}`;
        setCategories(prev => [...prev, { id, name: trimmed, icon: 'fas fa-tag' }]);
        setNewCatName('');
    };

    const handleHeroSectorChange = (idx: number, field: keyof HeroSector, value: any) => {
        setHeroSectors(prev => prev.map((sec, i) => (i === idx ? { ...sec, [field]: value } : sec)));
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        const slug = resolveCleanMasterBrandId();
        if (!slug) {
            appContext?.showMessage('تغيير كلمة المرور السحابية متاح للمتاجر المستقلة، استخدم Firebase Console للحساب الرئيسي', 'info');
            return;
        }
        const sessionRaw = localStorage.getItem(`t2_tenant_session_${slug}`);
        const token = sessionRaw ? JSON.parse(sessionRaw)?.token : '';
        if (!token) {
            appContext?.showMessage('يرجى تسجيل الدخول بحساب المالك الموثق أولاً', 'error');
            return;
        }
        setIsUpdatingPass(true);
        try {
            const res = await fetch('/api/tenant-auth?action=change-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ brandSlug: slug, oldPassword, newPassword }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.ok) {
                appContext?.showMessage(data.message || 'تم تغيير كلمة المرور بنجاح ✅', 'success');
                setOldPassword('');
                setNewPassword('');
            } else {
                appContext?.showMessage(data?.error || 'فشل تحديث كلمة المرور', 'error');
            }
        } catch {
            appContext?.showMessage('تعذر الاتصال بخدمة تغيير كلمة المرور', 'error');
        } finally {
            setIsUpdatingPass(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl p-5 border border-[#21808D]/20 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h3 className="text-xl font-black text-[#13343B] flex items-center gap-2">
                        <i className="fas fa-sliders-h text-[#21808D]"></i>
                        <span>استوديو إعدادات خدمات {nameAr}</span>
                    </h3>
                    <p className="text-xs text-[#626C71] mt-1">تخصيص الهوية، السجل التجاري والضريبي، بوابات الدفع، المناطق، الشرائح، والربط الذكي</p>
                </div>
                {activeSubTab !== 'integrations' && (
                    <button
                        onClick={handleSaveAll}
                        disabled={isSaving}
                        className="px-6 py-2.5 rounded-xl bg-[#21808D] text-white font-bold text-sm hover:bg-[#1D7480] transition-colors shadow-sm flex items-center gap-2 disabled:opacity-50"
                    >
                        <i className={`fas ${isSaving ? 'fa-spinner fa-spin' : 'fa-save'}`}></i>
                        <span>{isSaving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
                    </button>
                )}
            </div>

            {/* Responsive Wrapped 6 Tabs */}
            <div className="flex flex-wrap gap-2 bg-[#FCFCF9] p-2 rounded-2xl border border-[#5E5240]/[0.15]">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setActiveSubTab(t.id)}
                        className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                            activeSubTab === t.id
                                ? 'bg-[#21808D] text-white shadow-sm'
                                : 'bg-white text-[#626C71] border border-gray-200 hover:border-[#21808D]/40 hover:text-[#21808D]'
                        }`}
                    >
                        <i className={t.icon}></i>
                        <span>{t.label}</span>
                    </button>
                ))}
            </div>

            {/* Tab 1: Identity & Legal */}
            {activeSubTab === 'identity' && (
                <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
                    <div className="bg-[#21808D]/5 border border-[#21808D]/20 rounded-xl p-4">
                        <label className="block text-xs font-black text-[#21808D] mb-1.5">
                            <i className="fas fa-magic ml-1"></i>
                            محوّل مسميات النشاط الخدمي السريع (Vertical Preset)
                        </label>
                        <select
                            value={serviceVertical}
                            onChange={e => {
                                const key = e.target.value;
                                setServiceVertical(key);
                                const preset = VERTICAL_PRESETS[key];
                                if (preset) {
                                    setSlogan(preset.slogan);
                                    setDescriptionAr(preset.desc);
                                    setCategories(preset.categories);
                                    appContext?.showMessage(`تم تطبيق قالب "${preset.label}" — اضغط حفظ التغييرات للاعتماد`, 'info');
                                }
                            }}
                            className="w-full px-3.5 py-2.5 border border-[#21808D]/30 rounded-xl text-sm font-bold bg-white"
                        >
                            {Object.entries(VERTICAL_PRESETS).map(([k, v]) => (
                                <option key={k} value={k}>{v.label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">اسم البراند / الشركة (بالعربية)</label>
                            <input type="text" value={nameAr} onChange={e => setNameAr(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">الاسم بالإنجليزية (للعلامة المائية)</label>
                            <input type="text" value={nameEn} onChange={e => setNameEn(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">الشعار المختصر (Slogan)</label>
                            <input type="text" value={slogan} onChange={e => setSlogan(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">رابط الشعار (Logo URL)</label>
                            <input type="url" value={logoUrl} onChange={e => setLogoUrl(e.target.value)} placeholder="https://..." className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">رقم الهاتف</label>
                            <input type="text" value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">رقم الواتساب (بصيغة دولية مثل 2010...)</label>
                            <input type="text" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">البريد الإلكتروني</label>
                            <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">ساعات العمل</label>
                            <input type="text" value={workingHours} onChange={e => setWorkingHours(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">رقم السجل التجاري (يظهر في الفوتر والفاتورة)</label>
                            <input type="text" value={commercialRegister} onChange={e => setCommercialRegister(e.target.value)} placeholder="مثال: 147555" className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">رقم البطاقة الضريبية (يظهر في الفوتر والفاتورة)</label>
                            <input type="text" value={taxCardNumber} onChange={e => setTaxCardNumber(e.target.value)} placeholder="مثال: 333-703-873" className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">اللون الرئيسي للبراند (Theme Color)</label>
                            <div className="flex items-center gap-3">
                                <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="h-10 w-16 border rounded-lg cursor-pointer" />
                                <input type="text" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="flex-1 px-3 py-2 border rounded-xl text-sm font-mono" />
                            </div>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">الوصف التعريفي للنشاط</label>
                        <textarea value={descriptionAr} onChange={e => setDescriptionAr(e.target.value)} rows={2} className="w-full px-3.5 py-2.5 border rounded-xl text-sm" />
                    </div>
                </div>
            )}

            {/* Tab 2: Payment & Deposit */}
            {activeSubTab === 'payment' && (
                <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-5">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-200">
                        <div>
                            <h4 className="font-bold text-sm text-[#13343B]">تفعيل خيار الدفع كاش عند الزيارة</h4>
                            <p className="text-xs text-gray-500 mt-0.5">عند إلغاء التفعيل، يختفي خيار الدفع كاش تماماً من نموذج الحجز والفوتر ويكون الدفع إلكترونياً فقط.</p>
                        </div>
                        <input
                            type="checkbox"
                            checked={enableCash}
                            onChange={e => setEnableCash(e.target.checked)}
                            className="w-6 h-6 accent-[#21808D] cursor-pointer"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">نسبة العربون للدفع الإلكتروني (%)</label>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={advancePaymentPct}
                                onChange={e => setAdvancePaymentPct(Number(e.target.value))}
                                className="w-full px-3.5 py-2.5 border rounded-xl text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">نسبة خصم الدفع الإلكتروني (%)</label>
                            <input
                                type="number"
                                min={0}
                                max={90}
                                value={discountPct}
                                onChange={e => setDiscountPct(Number(e.target.value))}
                                className="w-full px-3.5 py-2.5 border rounded-xl text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">رقم التحويل (إنستاباي / فودافون كاش)</label>
                            <input
                                type="text"
                                value={instapayNumber}
                                onChange={e => setInstapayNumber(e.target.value)}
                                className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono"
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Tab 3: Coverage & Visit Fee */}
            {activeSubTab === 'coverage' && (
                <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-5">
                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">رسوم المعاينة / الزيارة الثابتة (جنيه - اتركه 0 للمعاينة المجانية)</label>
                        <input
                            type="number"
                            min={0}
                            value={visitFee}
                            onChange={e => setVisitFee(Number(e.target.value))}
                            className="w-full md:w-64 px-3.5 py-2.5 border rounded-xl text-sm"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-2">مناطق التغطية الحالية</label>
                        <div className="flex flex-wrap gap-2 mb-3">
                            {locations.map((loc, idx) => (
                                <span key={idx} className="inline-flex items-center gap-2 bg-[#21808D]/10 text-[#21808D] px-3 py-1.5 rounded-full text-xs font-bold">
                                    <span>{loc}</span>
                                    <button
                                        type="button"
                                        onClick={() => setLocations(prev => prev.filter((_, i) => i !== idx))}
                                        className="text-red-500 hover:text-red-700 font-black"
                                    >
                                        &times;
                                    </button>
                                </span>
                            ))}
                        </div>
                        <div className="flex gap-2 max-w-md">
                            <input
                                type="text"
                                value={newLocationInput}
                                onChange={e => setNewLocationInput(e.target.value)}
                                placeholder="أضف منطقة أو مدينة جديدة..."
                                className="flex-1 px-3.5 py-2 border rounded-xl text-sm"
                            />
                            <button
                                type="button"
                                onClick={handleAddLocation}
                                className="px-4 py-2 bg-[#21808D] text-white rounded-xl text-sm font-bold"
                            >
                                إضافة
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Tab 4: Dynamic Service Categories */}
            {activeSubTab === 'categories' && (
                <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
                    <h4 className="font-bold text-sm text-[#13343B]">إدارة أقسام الخدمات المعروضة في الصفحة الرئيسية</h4>
                    <div className="flex flex-wrap gap-2">
                        {categories.map((cat, idx) => (
                            <div key={cat.id} className="flex items-center gap-2 bg-gray-50 border border-gray-200 px-3 py-2 rounded-xl text-xs font-bold">
                                <span>{cat.name}</span>
                                <span className="text-gray-400 font-mono">({cat.id})</span>
                                <button
                                    type="button"
                                    onClick={() => setCategories(prev => prev.filter((_, i) => i !== idx))}
                                    className="text-red-500 hover:text-red-700"
                                >
                                    <i className="fas fa-times"></i>
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-2 max-w-md pt-2">
                        <input
                            type="text"
                            value={newCatName}
                            onChange={e => setNewCatName(e.target.value)}
                            placeholder="اسم القسم الجديد..."
                            className="flex-1 px-3.5 py-2 border rounded-xl text-sm"
                        />
                        <button
                            type="button"
                            onClick={handleAddCategory}
                            className="px-4 py-2 bg-[#21808D] text-white rounded-xl text-sm font-bold"
                        >
                            + إضافة قسم
                        </button>
                    </div>
                </div>
            )}

            {/* Tab 5: Hero Sectors */}
            {activeSubTab === 'hero' && (
                <div className="space-y-4">
                    {heroSectors.map((sec, idx) => (
                        <div key={sec.id} className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm space-y-3">
                            <div className="font-bold text-sm text-[#21808D]">شريحة العرض #{idx + 1}</div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 mb-1">اسم الزر / الشارة</label>
                                    <input type="text" value={sec.badge} onChange={e => handleHeroSectorChange(idx, 'badge', e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 mb-1">العنوان الرئيسي</label>
                                    <input type="text" value={sec.title} onChange={e => handleHeroSectorChange(idx, 'title', e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 mb-1">شارة السعر / الميزة</label>
                                    <input type="text" value={sec.highlightPrice} onChange={e => handleHeroSectorChange(idx, 'highlightPrice', e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 mb-1">رابط صورة الخلفية</label>
                                    <input type="url" value={sec.bgImage} onChange={e => handleHeroSectorChange(idx, 'bgImage', e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm font-mono" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">الوصف المختصر</label>
                                <input type="text" value={sec.subtitle} onChange={e => handleHeroSectorChange(idx, 'subtitle', e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm" />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Tab 6: Integrations, Pixels & Admin Password */}
            {activeSubTab === 'integrations' && (
                <div className="space-y-6">
                    <form onSubmit={handleChangePassword} className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
                        <h4 className="font-bold text-base text-[#13343B] flex items-center gap-2">
                            <i className="fas fa-key text-[#21808D]"></i>
                            <span>تغيير كلمة مرور لوحة الإدارة السحابية</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input
                                type="password"
                                value={oldPassword}
                                onChange={e => setOldPassword(e.target.value)}
                                placeholder="كلمة المرور الحالية"
                                className="px-3.5 py-2.5 border rounded-xl text-sm"
                                required
                            />
                            <input
                                type="password"
                                value={newPassword}
                                onChange={e => setNewPassword(e.target.value)}
                                placeholder="كلمة المرور الجديدة (6 أحرف على الأقل)"
                                className="px-3.5 py-2.5 border rounded-xl text-sm"
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={isUpdatingPass}
                            className="px-5 py-2 rounded-xl bg-[#13343B] text-white text-sm font-bold hover:bg-[#21808D] transition-colors disabled:opacity-50"
                        >
                            {isUpdatingPass ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
                        </button>
                    </form>
                    <IntegrationsManager />
                </div>
            )}
        </div>
    );
};

export default ServiceSettingsStudio;
