// C:\Users\ahmed\Downloads\clean-master\api\pixelTracker.ts
// محرك تتبع البكسل الإعلاني والتحليلات المتكامل لتطبيق الحجوزات والخدمات (Clean Master)

import { Service, SelectedService, Booking } from '../types';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

declare global {
  interface Window {
    fbq?: any;
    _fbq?: any;
    ttq?: any;
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    snaptr?: any;
  }
}

export interface TrackingSettings {
  metaPixelId?: string;
  tiktokPixelId?: string;
  gaMeasurementId?: string;
  snapchatPixelId?: string;
  enableTracking?: boolean;
}

let initializedMetaId: string | null = null;
let initializedTikTokId: string | null = null;
let initializedGAId: string | null = null;
let initializedSnapId: string | null = null;

/**
 * جلب إعدادات البكسل من Firestore أو LocalStorage
 */
export const loadAndInitPixels = async (): Promise<TrackingSettings | null> => {
  try {
    const docRef = doc(db, 'integration_settings', 'main');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as TrackingSettings;
      if (data && data.enableTracking !== false) {
        initPixels(data);
        return data;
      }
    }
  } catch (err) {
    console.warn('تعذر تحميل إعدادات البكسل من Firestore:', err);
  }
  return null;
};

/**
 * تهيئة وتحميل أكواد البكسل ديناميكياً
 */
export const initPixels = (settings?: TrackingSettings | null) => {
  if (!settings || settings.enableTracking === false) return;

  // 1. Meta Pixel
  const metaId = settings.metaPixelId?.trim();
  if (metaId && metaId !== initializedMetaId) {
    try {
      if (!window.fbq) {
        /* eslint-disable */
        (function (f: any, b: any, e: any, v: any, n?: any, t?: any, s?: any) {
          if (f.fbq) return;
          n = f.fbq = function () {
            n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
          };
          if (!f._fbq) f._fbq = n;
          n.push = n;
          n.loaded = !0;
          n.version = '2.0';
          n.queue = [];
          t = b.createElement(e);
          t.async = !0;
          t.src = v;
          s = b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t, s);
        })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
        /* eslint-enable */
      }
      window.fbq('init', metaId);
      window.fbq('track', 'PageView');
      initializedMetaId = metaId;
      console.log(`🎯 [CleanMaster Pixels] تم تفعيل Meta Pixel ID: ${metaId}`);
    } catch (e) {
      console.warn('فشل تهيئة Meta Pixel:', e);
    }
  }

  // 2. TikTok Pixel
  const tiktokId = settings.tiktokPixelId?.trim();
  if (tiktokId && tiktokId !== initializedTikTokId) {
    try {
      if (!window.ttq) {
        /* eslint-disable */
        (function (w: any, d: any, t: any) {
          w.TiktokAnalyticsObject = t;
          var ttq = (w[t] = w[t] || []);
          ttq.methods = [
            'page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias',
            'group', 'enableCookie', 'disableCookie'
          ];
          ttq.setAndDefer = function (t: any, e: any) {
            t[e] = function () {
              t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
            };
          };
          for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
          ttq.instance = function (t: any) {
            var e = ttq._i[t] || [];
            for (var n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]);
            return e;
          };
          ttq.load = function (e: any, n: any) {
            var i = 'https://analytics.tiktok.com/i18n/pixel/events.js';
            ttq._i = ttq._i || {};
            ttq._i[e] = [];
            ttq._i[e]._u = i;
            ttq._t = ttq._t || {};
            ttq._t[e] = +new Date();
            ttq._o = ttq._o || {};
            ttq._o[e] = n || {};
            var o = d.createElement('script');
            o.type = 'text/javascript';
            o.async = !0;
            o.src = i + '?sdkid=' + e + '&lib=' + t;
            var a = d.getElementsByTagName('script')[0];
            a.parentNode.insertBefore(o, a);
          };
        })(window, document, 'ttq');
        /* eslint-enable */
      }
      window.ttq.load(tiktokId);
      window.ttq.page();
      initializedTikTokId = tiktokId;
      console.log(`🎯 [CleanMaster Pixels] تم تفعيل TikTok Pixel ID: ${tiktokId}`);
    } catch (e) {
      console.warn('فشل تهيئة TikTok Pixel:', e);
    }
  }

  // 3. Google Analytics 4
  const gaId = settings.gaMeasurementId?.trim();
  if (gaId && gaId !== initializedGAId) {
    try {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
      document.head.appendChild(script);

      window.dataLayer = window.dataLayer || [];
      function gtag(...args: any[]) {
        window.dataLayer?.push(arguments);
      }
      window.gtag = gtag;
      window.gtag('js', new Date());
      window.gtag('config', gaId);
      initializedGAId = gaId;
      console.log(`🎯 [CleanMaster Pixels] تم تفعيل Google Analytics 4 ID: ${gaId}`);
    } catch (e) {
      console.warn('فشل تهيئة Google Analytics:', e);
    }
  }

  // 4. Snapchat Pixel
  const snapId = settings.snapchatPixelId?.trim();
  if (snapId && snapId !== initializedSnapId) {
    try {
      if (!window.snaptr) {
        /* eslint-disable */
        (function (e: any, t: any, n: any) {
          if (e.snaptr) return;
          var a: any = (e.snaptr = function () {
            a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments);
          });
          a.queue = [];
          var s = 'script',
            r = t.createElement(s);
          r.async = !0;
          r.src = n;
          var u = t.getElementsByTagName(s)[0];
          u.parentNode.insertBefore(r, u);
        })(window, document, 'https://sc-static.net/scevent.min.js');
        /* eslint-enable */
      }
      window.snaptr('init', snapId);
      window.snaptr('track', 'PAGE_VIEW');
      initializedSnapId = snapId;
      console.log(`🎯 [CleanMaster Pixels] تم تفعيل Snapchat Pixel ID: ${snapId}`);
    } catch (e) {
      console.warn('فشل تهيئة Snapchat Pixel:', e);
    }
  }
};

/**
 * تتبع زيارة الصفحة (PageView)
 */
export const trackPageView = (pageTitle = 'كلين ماستر - خدمات النظافة المتخصصة') => {
  try {
    if (window.fbq) window.fbq('track', 'PageView');
    if (window.ttq) window.ttq.page();
    if (window.gtag) window.gtag('event', 'page_view', { page_title: pageTitle });
    if (window.snaptr) window.snaptr('track', 'PAGE_VIEW');
  } catch (err) {
    console.error('Error tracking PageView:', err);
  }
};

/**
 * تتبع استعراض خدمة (ViewContent)
 */
export const trackViewContent = (service: Service, currency = 'EGP') => {
  if (!service) return;
  try {
    const price = Number(service.price) || 0;
    const name = service.name_ar || service.id;

    if (window.fbq) {
      window.fbq('track', 'ViewContent', {
        content_name: name,
        content_ids: [service.id],
        content_type: 'service',
        value: price,
        currency
      });
    }

    if (window.ttq) {
      window.ttq.track('ViewContent', {
        content_id: service.id,
        content_type: 'service',
        content_name: name,
        price,
        currency
      });
    }

    if (window.gtag) {
      window.gtag('event', 'view_item', {
        currency,
        value: price,
        items: [{ item_id: service.id, item_name: name, price }]
      });
    }

    if (window.snaptr) {
      window.snaptr('track', 'VIEW_CONTENT', {
        item_ids: [service.id],
        price,
        currency
      });
    }
  } catch (err) {
    console.error('Error tracking ViewContent:', err);
  }
};

/**
 * تتبع فتح نموذج الحجز وبدء إدخال البيانات (InitiateCheckout / Lead)
 */
export const trackInitiateCheckout = (services: SelectedService[], totalAmount: number, currency = 'EGP') => {
  try {
    const contentIds = services.map(s => (s as any).service?.id || s.id);
    const serviceNames = services.map(s => (s as any).service?.name_ar || s.name_ar).join(', ');

    if (window.fbq) {
      window.fbq('track', 'InitiateCheckout', {
        content_ids: contentIds,
        content_name: serviceNames,
        content_type: 'service',
        value: totalAmount,
        currency,
        num_items: services.length
      });
    }

    if (window.ttq) {
      window.ttq.track('InitiateCheckout', {
        contents: services.map(s => ({
          content_id: (s as any).service?.id || s.id,
          content_name: (s as any).service?.name_ar || s.name_ar,
          quantity: s.quantity,
          price: (s as any).service?.price ?? s.price
        })),
        value: totalAmount,
        currency
      });
    }

    if (window.gtag) {
      window.gtag('event', 'begin_checkout', {
        currency,
        value: totalAmount,
        items: services.map(s => ({
          item_id: (s as any).service?.id || s.id,
          item_name: (s as any).service?.name_ar || s.name_ar,
          price: (s as any).service?.price ?? s.price,
          quantity: s.quantity
        }))
      });
    }

    if (window.snaptr) {
      window.snaptr('track', 'START_CHECKOUT', {
        item_ids: contentIds,
        price: totalAmount,
        currency
      });
    }
  } catch (err) {
    console.error('Error tracking InitiateCheckout:', err);
  }
};

/**
 * تتبع تأكيد الحجز والتحويل الناجح (Schedule & Purchase)
 */
export const trackBookingConfirmed = (booking: Booking, currency = 'EGP') => {
  if (!booking) return;
  try {
    const bookingId = booking.bookingId || ('BKG-' + Date.now());
    const finalPrice = Number(booking.finalPrice || (booking as any).totalPrice) || 0;
    const contentIds = (booking.services || []).map(s => (s as any).service?.id || s.id || 'service');

    // 1. Meta: Schedule Event + Purchase Event
    if (window.fbq) {
      window.fbq('track', 'Schedule', {
        content_ids: contentIds,
        value: finalPrice,
        currency,
        booking_id: bookingId
      });
      window.fbq('track', 'Purchase', {
        content_ids: contentIds,
        content_type: 'service',
        value: finalPrice,
        currency,
        num_items: booking.services?.length || 1
      });
    }

    // 2. TikTok: CompletePayment
    if (window.ttq) {
      window.ttq.track('CompletePayment', {
        contents: (booking.services || []).map(s => ({
          content_id: (s as any).service?.id || s.id,
          content_name: (s as any).service?.name_ar || s.name_ar || 'خدمة معتمدة',
          quantity: s.quantity || 1,
          price: (s as any).service?.price ?? s.price ?? finalPrice
        })),
        value: finalPrice,
        currency
      });
    }

    // 3. Google Analytics 4: Purchase
    if (window.gtag) {
      window.gtag('event', 'purchase', {
        transaction_id: bookingId,
        value: finalPrice,
        currency,
        items: (booking.services || []).map(s => ({
          item_id: (s as any).service?.id || s.id,
          item_name: (s as any).service?.name_ar || s.name_ar,
          price: (s as any).service?.price ?? s.price ?? finalPrice
        }))
      });
    }

    // 4. Snapchat: PURCHASE
    if (window.snaptr) {
      window.snaptr('track', 'PURCHASE', {
        transaction_id: bookingId,
        item_ids: contentIds,
        price: finalPrice,
        currency
      });
    }

    console.log(`🎉 [CleanMaster Pixels] تم تسجيل نجاح الحجز #${bookingId} بقيمة ${finalPrice} ${currency}`);
  } catch (err) {
    console.error('Error tracking BookingConfirmed:', err);
  }
};
