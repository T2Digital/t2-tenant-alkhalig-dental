


export type ServiceType = "meter" | "fixed" | "hour" | "session" | "consultation";
export type ServiceCategory = string;

export interface ServiceCategoryItem {
    id: string;
    name: string;
    icon?: string;
}

export interface HeroSector {
    id: string;
    title: string;
    subtitle: string;
    badge: string;
    icon: string;
    stats: string;
    highlightPrice: string;
    features: string[];
    bgImage: string;
}

export interface ServiceSEO {
    title: string;
    description: string;
    keywords: string[];
}

export interface Service {
  id: string;
  name_ar: string;
  price: number;
  type: ServiceType;
  category: ServiceCategory;
  description_ar: string;
  icon: string;
  includes: string[];
  minimum_charge?: number;
  notes?: string;
  video_url?: string;
  seo?: ServiceSEO;
}

export interface SelectedService extends Service {
    quantity: number;
    totalPrice: number;
}

export interface Photo {
    url: string;
    thumb: string;
    title: string;
    delete_url: string;
}

export interface Location {
    latitude: number;
    longitude: number;
    url: string;
    accuracy: number;
}

export type BookingStatus = "new" | "confirmed" | "in-progress" | "completed" | "cancelled";

export interface Booking {
  services: SelectedService[];
  basePrice: number;
  paymentMethod: 'cash' | 'electronic';
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  date: string;
  time: string;
  notes?: string;
  location: Location | null;
  photos: Photo[];
  paymentProof: Photo | null;
  bookingId: string;
  timestamp: string;
  status: BookingStatus;
  finalPrice: number;
  discountAmount: number;
  advancePayment: number;
}

export interface Testimonial {
    id: number;
    name: string;
    role: string; // e.g., "عميل مميز" or "مدير شركة"
    content: string;
    rating: number;
    avatar?: string;
}

export interface BeforeAfterImage {
    before: string;
    after: string;
    label: string;
}
