import { collection as fsCollection, doc as fsDoc, Firestore } from 'firebase/firestore';
import { appData } from './constants';
import { HeroSector, ServiceCategoryItem, BeforeAfterImage } from './types';

export interface CleanMasterTenantConfig {
  id: string;
  slug: string;
  name: string;
  slogan?: string;
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  adminEmail?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  businessType?: string;
  directKnowledge?: string;
  productsCatalog?: any[];
  commercialRegister?: string;
  taxCardNumber?: string;
  workingHours?: string;
  enableCash?: boolean;
  advancePaymentPct?: number;
  discountPct?: number;
  visitFee?: number;
  instapayNumber?: string;
  locations?: string[];
  categories?: ServiceCategoryItem[] | string[];
  heroSectors?: HeroSector[];
  before_after?: BeforeAfterImage[];
  subscriptionStatus?: 'active' | 'trial' | 'expired';
  appAccessMode?: 'full_app' | 'landing_page';
  studioLandingPageUrl?: string;
  planId?: string;
  planNameAr?: string;
  trialEndsAt?: string;
  trialDaysLeft?: number | null;
  upgradeUrl?: string;
}

function renderCleanMasterLandingGate(brand: CleanMasterTenantConfig) {
  if (typeof document === 'undefined' || document.getElementById('ezzel-landing-gate')) return;
  const waNum = String(brand.whatsapp || brand.phone || appData.company_info.phone || '01013373634').replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${waNum.startsWith('0') ? `2${waNum}` : waNum}?text=${encodeURIComponent(`مرحباً ${brand.name}، أرغب في الحجز أو الاستفسار الآن`)}`;
  const overlay = document.createElement('div');
  overlay.id = 'ezzel-landing-gate';
  overlay.dir = 'rtl';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:999998;overflow:auto;background:#020617;padding:24px 16px;font-family:Cairo,sans-serif;color:#fff;';
  overlay.innerHTML = `
    <div style="max-width:560px;margin:0 auto;background:#0f172a;border:1px solid #10b981;border-radius:24px;padding:28px;text-align:center;">
      <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(16,185,129,0.15);color:#34d399;font-size:11px;font-weight:800;margin-bottom:10px;">Landing Page • ${brand.planNameAr || 'باقة النمو الاحترافية 5,000 ج.م'}</div>
      ${brand.logoUrl ? `<img src="${brand.logoUrl}" alt="${brand.name}" style="width:72px;height:72px;border-radius:18px;object-fit:cover;margin:0 auto 12px;display:block;border:2px solid #10b981;" />` : ''}
      <h1 style="margin:0 0 8px;font-size:24px;font-weight:900;">${brand.name}</h1>
      <p style="margin:0 0 18px;font-size:13.5px;color:#cbd5e1;line-height:1.7;">${brand.slogan || brand.businessType || 'تواصل مباشرة للحجز السريع عبر واتساب'}</p>
      <a href="${waHref}" target="_blank" rel="noreferrer" style="display:block;width:100%;padding:13px;border-radius:14px;background:#25D366;color:#020617;font-weight:900;font-size:15px;text-decoration:none;margin-bottom:14px;">💬 احجز الآن عبر واتساب مباشرة</a>
      <a href="${brand.upgradeUrl || 'https://t2os.app/pricing'}" target="_blank" rel="noreferrer" style="display:inline-block;padding:10px 20px;border-radius:12px;background:#38bdf8;color:#020617;font-weight:900;font-size:13px;text-decoration:none;">ترقية لباقة النمو 5,000 ج.م لفتح نظام الحجوزات الكامل</a>
    </div>
  `;
  document.body.appendChild(overlay);
}

function renderCleanMasterTrialPaywall(brand: CleanMasterTenantConfig) {
  if (typeof document === 'undefined' || document.getElementById('ezzel-trial-paywall')) return;
  const overlay = document.createElement('div');
  overlay.id = 'ezzel-trial-paywall';
  overlay.dir = 'rtl';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(2,6,23,0.96);backdrop-filter:blur(14px);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Cairo,sans-serif;color:#fff;';
  overlay.innerHTML = `
    <div style="max-width:480px;width:100%;background:#0f172a;border:2px solid #f59e0b;border-radius:24px;padding:32px;text-align:center;box-shadow:0 25px 70px rgba(245,158,11,0.25);">
      ${brand.logoUrl ? `<img src="${brand.logoUrl}" alt="${brand.name}" style="width:68px;height:68px;border-radius:16px;object-fit:cover;margin:0 auto 14px;border:2px solid #f59e0b;" />` : ''}
      <div style="font-size:12px;color:#fbbf24;font-weight:800;margin-bottom:6px;">انتهت فترة التجربة المجانية (7 أيام)</div>
      <h2 style="font-size:22px;font-weight:900;margin:0 0 10px;">تطبيق ${brand.name} متوقف مؤقتاً</h2>
      <p style="font-size:14px;color:#cbd5e1;line-height:1.8;margin:0 0 22px;">
        للاستمرار في تشغيل تطبيق الحجوزات واستقبال العملاء، يرجى تفعيل <b>باقة النمو (5,000 ج.م) أو أي باقة أعلى</b> عبر منظومة الظل.
      </p>
      <a href="${brand.upgradeUrl || 'https://t2os.app/pricing'}" target="_blank" rel="noreferrer"
         style="display:inline-block;width:100%;padding:14px 20px;border-radius:14px;background:linear-gradient(90deg,#f59e0b,#10b981);color:#020617;font-weight:900;font-size:15px;text-decoration:none;">
        ⚡ تفعيل باقة 5,000 ج.م أو أعلى وإعادة تشغيل التطبيق
      </a>
    </div>
  `;
  document.body.appendChild(overlay);
}

export function applyCleanMasterDynamicPwaAndTheme(brand: Partial<CleanMasterTenantConfig>) {
  if (typeof document === 'undefined') return;
  const primary = brand.primaryColor || '#21808D';
  const accent = brand.accentColor || '#13343B';

  document.documentElement.style.setProperty('--primary', primary);
  document.documentElement.style.setProperty('--brand-primary', primary);
  document.documentElement.style.setProperty('--brand-accent', accent);

  let styleEl = document.getElementById('tenant-theme-override');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'tenant-theme-override';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `
    .bg-\\[\\#21808D\\] { background-color: ${primary} !important; }
    .text-\\[\\#21808D\\] { color: ${primary} !important; }
    .border-\\[\\#21808D\\] { border-color: ${primary} !important; }
  `;

  let themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (!themeMeta) {
    themeMeta = document.createElement('meta');
    themeMeta.name = 'theme-color';
    document.head.appendChild(themeMeta);
  }
  themeMeta.content = primary;

  if (brand.logoUrl) {
    let iconLink = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = brand.logoUrl;
  }

  if (brand.name) {
    document.title = `${brand.name} | حجز الخدمات والمواعيد`;
    try {
      const manifestObj = {
        name: brand.name,
        short_name: brand.name.slice(0, 14),
        description: brand.slogan || brand.businessType || brand.name,
        start_url: window.location.pathname + window.location.search,
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: primary,
        icons: brand.logoUrl
          ? [
              { src: brand.logoUrl, sizes: '192x192', type: 'image/png' },
              { src: brand.logoUrl, sizes: '512x512', type: 'image/png' }
            ]
          : []
      };
      const blobUrl = URL.createObjectURL(new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' }));
      let manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
      if (!manifestLink) {
        manifestLink = document.createElement('link');
        manifestLink.rel = 'manifest';
        document.head.appendChild(manifestLink);
      }
      manifestLink.href = blobUrl;
    } catch {}
  }
}

export function applyTenantIdentity(brand: Partial<CleanMasterTenantConfig> & Record<string, any>) {
  if (!brand || typeof brand !== 'object') return;

  const normSlug = normalizeSlug(String(brand.slug || brand.id || ''));
  const isDefaultCleanMaster = !normSlug || normSlug === 'clean-master' || normSlug === 'clean_master' || normSlug === 'default';

  if (brand.name || brand.name_ar) {
    const ar = String(brand.name_ar || brand.name || appData.company_info.name_ar).trim();
    appData.company_info.name_ar = ar;
    appData.company_info.name_en = String(brand.name_en || brand.name || ar).trim();
  }
  if (!isDefaultCleanMaster) {
    // Strict Tenant Isolation: NEVER let Clean Master defaults bleed onto another brand's page
    appData.company_info.logoUrl = String(brand.logoUrl || '').trim();
    appData.company_info.slogan = String(brand.slogan || `${appData.company_info.name_ar} — خدمات احترافية متكاملة`).trim();
    appData.company_info.description_ar = String(brand.description_ar || brand.slogan || brand.directKnowledge || brand.businessType || appData.company_info.name_ar).trim();
    appData.company_info.email = String(brand.email || (normSlug ? `contact@${normSlug}.t2os.app` : 'info@t2os.app'));
    appData.before_after = Array.isArray(brand.before_after) ? (brand.before_after as BeforeAfterImage[]) : [];
    appData.testimonials = Array.isArray((brand as any).testimonials) && (brand as any).testimonials.length > 0
      ? (brand as any).testimonials
      : [
          { id: 1, name: 'أحمد محمود', role: 'عميل دائم', content: `تجربة ممتازة وسرعة استجابة رائعة من فريق ${appData.company_info.name_ar}.`, rating: 5 },
          { id: 2, name: 'سارة علي', role: 'عميلة موثقة', content: `جودة عالية والتزام بالمواعيد وأسلوب تعامل راقٍ مع ${appData.company_info.name_ar}.`, rating: 5 },
          { id: 3, name: 'م. كريم عادل', role: 'مدير شركة', content: `الحجز الإلكتروني وسرعة التواصل عبر الواتساب وفّروا علينا وقتاً كبيراً.`, rating: 5 },
        ];
    appData.company_info.working_hours = String(brand.workingHours || brand.working_hours || 'متاح للحجز طوال أيام الأسبوع');
    appData.company_info.locations = Array.isArray(brand.locations) && brand.locations.length > 0
      ? brand.locations.map((x: any) => String(x)).filter(Boolean)
      : ['القاهرة والجيزة', 'جميع المحافظات حسب الموعد'];
    if (!Array.isArray(brand.heroSectors) || brand.heroSectors.length === 0) {
      appData.heroSectors = [
        {
          id: 'main_sector',
          title: String(brand.businessType || appData.company_info.name_ar),
          badge: String(brand.name || appData.company_info.name_ar),
          subtitle: String(brand.slogan || 'احجز خدمتك أو اطلب استشارتك مباشرة في خطوات بسيطة'),
          icon: 'fas fa-star',
          stats: 'حجز فوري ومؤكد',
          bgImage: 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1200&q=80',
          features: ['جودة مضمونة', 'حجز إلكتروني فوري', 'دعم مباشر عبر واتساب'],
        },
      ];
    }
    if (!Array.isArray(brand.categories) || brand.categories.length === 0) {
      const catNames = Array.from(
        new Set(
          (Array.isArray(brand.productsCatalog) ? brand.productsCatalog : [])
            .map((p: any) => String(p?.category || '').trim())
            .filter(Boolean)
        )
      );
      appData.categories = (catNames.length > 0 ? catNames : [String(brand.businessType || 'الخدمات المميزة')]).map((c, idx) => ({
        id: `cat_${idx + 1}`,
        name: c,
        icon: 'fas fa-concierge-bell',
      }));
    }
  } else {
    if (brand.slogan) appData.company_info.slogan = String(brand.slogan);
    if (brand.description_ar || brand.slogan || brand.directKnowledge || brand.businessType) {
      appData.company_info.description_ar = String(
        brand.description_ar || brand.slogan || brand.directKnowledge || brand.businessType || appData.company_info.description_ar
      );
    }
    if (brand.logoUrl !== undefined && String(brand.logoUrl).trim()) {
      appData.company_info.logoUrl = String(brand.logoUrl).trim();
    }
    if (brand.email) appData.company_info.email = String(brand.email);
  }
  if (brand.phone) {
    appData.company_info.phone = String(brand.phone);
    if (!brand.payment_number && !brand.instapayNumber) {
      appData.company_info.payment_number = String(brand.phone);
    }
    if (!brand.whatsapp) {
      const digits = String(brand.phone).replace(/[^0-9]/g, '');
      const wa = digits.startsWith('0') ? `2${digits}` : digits;
      appData.company_info.whatsapp = wa;
      appData.config.whatsapp_number = wa;
    }
  }
  if (brand.whatsapp) {
    appData.company_info.whatsapp = String(brand.whatsapp);
    appData.config.whatsapp_number = String(brand.whatsapp);
  }
  if (brand.commercialRegister !== undefined) appData.company_info.commercialRegister = String(brand.commercialRegister || '');
  if (brand.taxCardNumber !== undefined) appData.company_info.taxCardNumber = String(brand.taxCardNumber || '');
  if (brand.workingHours || brand.working_hours) {
    appData.company_info.working_hours = String(brand.workingHours || brand.working_hours);
  }

  if (brand.instapayNumber || brand.payment_number) {
    const payNum = String(brand.instapayNumber || brand.payment_number);
    appData.company_info.payment_number = payNum;
    appData.config.payment_number = payNum;
    appData.config.instapayNumber = payNum;
  }
  if (typeof brand.enableCash === 'boolean') {
    appData.config.enableCash = brand.enableCash;
  }
  if (brand.advancePaymentPct !== undefined || brand.advance_payment_percentage !== undefined) {
    const val = Number(brand.advancePaymentPct ?? brand.advance_payment_percentage);
    if (Number.isFinite(val) && val >= 0) appData.config.advance_payment_percentage = val;
  }
  if (brand.discountPct !== undefined || brand.discount_percentage !== undefined) {
    const val = Number(brand.discountPct ?? brand.discount_percentage);
    if (Number.isFinite(val) && val >= 0) appData.config.discount_percentage = val;
  }
  if (brand.visitFee !== undefined) {
    const val = Number(brand.visitFee);
    if (Number.isFinite(val) && val >= 0) appData.config.visitFee = val;
  }

  if (Array.isArray(brand.locations) && brand.locations.length > 0) {
    appData.company_info.locations = brand.locations.map((x: any) => String(x)).filter(Boolean);
  }

  if (Array.isArray(brand.categories) && brand.categories.length > 0) {
    appData.categories = brand.categories.map((c: any, idx: number) =>
      typeof c === 'string'
        ? { id: c, name: c, icon: 'fas fa-tag' }
        : { id: String(c.id || `cat_${idx + 1}`), name: String(c.name || c.id || ''), icon: String(c.icon || 'fas fa-tag') }
    );
  }

  if (Array.isArray(brand.heroSectors) && brand.heroSectors.length > 0) {
    appData.heroSectors = brand.heroSectors as HeroSector[];
  }

  if (Array.isArray(brand.before_after) && brand.before_after.length > 0) {
    appData.before_after = brand.before_after as BeforeAfterImage[];
  }

  if (Array.isArray(brand.productsCatalog) && brand.productsCatalog.length > 0) {
    appData.services = brand.productsCatalog.map((item: any, idx: number) => ({
      id: String(item.id || `tenant_srv_${idx + 1}`),
      name_ar: String(item.name_ar || item.name || `خدمة ${idx + 1}`),
      category: String(item.category || brand.businessType || 'home_cleaning'),
      type: (['meter', 'fixed', 'hour', 'session', 'consultation'].includes(item.type) ? item.type : 'fixed'),
      price: Number(item.numericPrice ?? item.price ?? String(item.price || '').replace(/[^\d.]/g, '')) || 500,
      description_ar: String(item.description_ar || item.description || brand.slogan || 'خدمة معتمدة متاحة للحجز الفوري'),
      icon: String(item.icon || 'fas fa-concierge-bell'),
      includes: Array.isArray(item.includes) ? item.includes : ['ضمان الجودة', 'فريق متخصص'],
    }));
  }

  applyCleanMasterDynamicPwaAndTheme(brand);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tenant-settings-updated', { detail: brand }));
  }
}

function normalizeSlug(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function consumeCleanMasterSsoToken(brandId: string): Promise<{ ok: boolean; user?: any }> {
  if (typeof window === 'undefined' || !brandId) return { ok: false };
  const params = new URLSearchParams(window.location.search);
  const ssoToken = params.get('ssoToken');
  if (!ssoToken) return { ok: false };

  try {
    const res = await fetch(
      `/api/tenant-auth?action=verify&brandSlug=${encodeURIComponent(brandId)}`,
      { headers: { Authorization: `Bearer ${ssoToken}` } }
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.ok && data?.user) {
      try {
        localStorage.setItem('cleanmaster_admin_auth', 'true');
        localStorage.setItem(
          `t2_tenant_session_${brandId}`,
          JSON.stringify({ token: ssoToken, user: data.user })
        );
      } catch {}
      params.delete('ssoToken');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash || ''}`;
      window.history.replaceState(null, '', nextUrl);
      window.dispatchEvent(new CustomEvent('cleanmaster-sso-login', { detail: { brandId, user: data.user } }));
      return { ok: true, user: data.user };
    }
  } catch {}
  return { ok: false };
}

export function resolveCleanMasterBrandId(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('brandId') || params.get('tenant');
  if (fromQuery) return fromQuery.trim();

  const pathMatch = (window.location.pathname || '').match(/^\/b\/([^/?#]+)/i);
  if (pathMatch && pathMatch[1]) {
    return decodeURIComponent(pathMatch[1]).trim();
  }

  // @ts-ignore
  const fromEnv = typeof import.meta !== 'undefined' && import.meta.env?.VITE_TENANT_BRAND_ID;
  if (fromEnv && String(fromEnv).trim()) return String(fromEnv).trim();

  const cachedCfgSlug = (window as any).__TENANT_CONFIG_SLUG__;
  if (cachedCfgSlug && cachedCfgSlug !== 'clean-master' && cachedCfgSlug !== 'default') {
    return String(cachedCfgSlug);
  }

  const host = window.location.hostname || '';
  const parts = host.split('.');
  if (parts.length >= 3) {
    const sub = parts[0].toLowerCase().replace(/^t2-tenant-/, '');
    if (
      sub &&
      !['www', 'b', 's', 'cleanmaster', 'clean-master', 'cleanmaster-lac', 'clean-master-egy', 't2os-apps', 'shop', 'store', 'app', 'apps', 'book', 't2digital', 'localhost', '127'].includes(sub) &&
      !sub.startsWith('cleanmaster-') &&
      !sub.startsWith('clean-master-')
    ) {
      return sub;
    }
  }
  return null;
}

export async function bootstrapCleanMasterTenant(): Promise<CleanMasterTenantConfig | null> {
  let brand: CleanMasterTenantConfig | null = null;
  let localSlug: string | null = null;
  const requestedBrandId = resolveCleanMasterBrandId();

  // Step 1: Read static /tenant-config.json only when no mismatched dynamic slug is requested
  try {
    const cfgRes = await fetch('/tenant-config.json', { cache: 'no-store' });
    if (cfgRes.ok) {
      const cfg = await cfgRes.json();
      if (cfg && typeof cfg === 'object' && cfg.name) {
        const candidateSlug = String(cfg.slug || cfg.brandId || cfg.id || '').trim() || null;
        const matchesRequested =
          !requestedBrandId ||
          (candidateSlug && normalizeSlug(candidateSlug) === normalizeSlug(requestedBrandId));
        if (matchesRequested) {
          localSlug = candidateSlug;
          if (localSlug && typeof window !== 'undefined') {
            (window as any).__TENANT_CONFIG_SLUG__ = localSlug;
          }
          brand = {
            id: cfg.brandId || cfg.id || localSlug || 'clean_master',
            slug: localSlug || 'clean-master',
            name: cfg.name,
            slogan: cfg.slogan || '',
            logoUrl: cfg.logoUrl || '',
            phone: cfg.phone || '',
            whatsapp: cfg.whatsapp || cfg.phone || '',
            email: cfg.email || '',
            adminEmail: cfg.adminEmail || '',
            businessType: cfg.businessType || '',
            commercialRegister: cfg.commercialRegister || '',
            taxCardNumber: cfg.taxCardNumber || '',
            workingHours: cfg.workingHours || '',
            enableCash: typeof cfg.enableCash === 'boolean' ? cfg.enableCash : true,
            advancePaymentPct: cfg.advancePaymentPct,
            discountPct: cfg.discountPct,
            visitFee: cfg.visitFee,
            instapayNumber: cfg.instapayNumber || '',
            locations: Array.isArray(cfg.locations) ? cfg.locations : undefined,
            categories: Array.isArray(cfg.categories) ? cfg.categories : undefined,
            heroSectors: Array.isArray(cfg.heroSectors) ? cfg.heroSectors : undefined,
            productsCatalog: Array.isArray(cfg.productsCatalog) ? cfg.productsCatalog : [],
            primaryColor: cfg.primaryColor || '#21808D',
            accentColor: cfg.accentColor || '#13343B',
          };
        }
      }
    }
  } catch {}

  const brandId = requestedBrandId || (localSlug && localSlug !== 'clean-master' && localSlug !== 'default' ? localSlug : null);

  if (brandId) {
    await consumeCleanMasterSsoToken(brandId);
  }

  // @ts-ignore
  const enableLivePoll = typeof import.meta !== 'undefined' && import.meta.env?.VITE_ENABLE_EZZEL_LIVE_POLL === 'true';

  // Step 2: Poll Ez-Zel whenever no static config matched (e.g. /b/<slug> multi-tenant) OR live poll enabled
  if (brandId && (!brand || enableLivePoll)) {
    // @ts-ignore
    const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_EZZEL_API_URL) || 'https://t2os.app';
    try {
      const res = await fetch(`${String(baseUrl).replace(/\/$/, '')}/api/public/brand/${encodeURIComponent(brandId)}`, {
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data?.brand) {
          brand = { ...(brand || {}), ...data.brand };
        }
      }
    } catch {}
  }

  if (!brand) {
    if (brandId && !['clean-master', 'clean_master', 'default'].includes(normalizeSlug(brandId))) {
      appData.services = [];
      appData.company_info.name_ar = brandId;
      appData.company_info.slogan = 'متجر وخدمات تحت التجهيز على منظومة T2OS';
      appData.heroSectors = [];
      appData.before_after = [];
    }
    return null;
  }

  (window as any).__TENANT_BRAND__ = brand;
  applyTenantIdentity(brand);

  if (brand.subscriptionStatus === 'expired') {
    renderCleanMasterTrialPaywall(brand);
  } else if (brand.appAccessMode === 'landing_page') {
    if (brand.studioLandingPageUrl && !window.location.href.startsWith(brand.studioLandingPageUrl)) {
      window.location.replace(brand.studioLandingPageUrl);
    } else {
      renderCleanMasterLandingGate(brand);
    }
  }

  // Only return banner object if this is an isolated tenant (not default clean-master template)
  if (!brandId) return null;
  return brand;
}

export function tenantCollection(db: Firestore, path: string, ...pathSegments: string[]) {
  const brandId = resolveCleanMasterBrandId();
  if (!brandId) {
    return fsCollection(db, path, ...pathSegments);
  }
  return fsCollection(db, 'tenants', brandId, path, ...pathSegments);
}

export function tenantDoc(db: Firestore, path: string, ...pathSegments: string[]) {
  const brandId = resolveCleanMasterBrandId();
  if (!brandId) {
    return fsDoc(db, path, ...pathSegments);
  }
  return fsDoc(db, 'tenants', brandId, path, ...pathSegments);
}
