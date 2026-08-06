export type CategorySlug = string;

export interface Category {
  slug: CategorySlug;
  nameEn: string;
  nameAr: string;
}

export interface ColourOption {
  id: string;
  nameEn: string;
  nameAr: string;
  /** Swatch hex — display only */
  hex: string;
  /** Cutout for this colourway, relative to /public */
  image: string;
}

export interface SizeOption {
  id: string;
  label: string;
}

/** Stock keyed `${colourId}:${sizeId}` — absent means 0 */
export type StockMap = Record<string, number>;

export interface Product {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descEn: string;
  descAr: string;
  price: number;
  category: CategorySlug;
  colours: ColourOption[];
  sizes: SizeOption[];
  stock: StockMap;
  featured?: boolean;
}

export interface CartLine {
  key: string;
  productId: string;
  colourId: string;
  sizeId: string;
  qty: number;
}

export type CouponType = 'percent' | 'fixed';

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  /** ISO date, optional */
  expiresAt?: string;
  usageLimit?: number;
  usedCount: number;
  active: boolean;
}

export interface SocialLink {
  id: string;
  label: string;
  url: string;
  /** icon key resolved by the Icon component */
  icon: string;
}

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled';
export type PaymentMethod = 'visa' | 'vodafone';

export interface OrderItem {
  productId: string;
  nameEn: string;
  nameAr: string;
  image: string;
  colourNameEn: string;
  colourNameAr: string;
  sizeLabel: string;
  qty: number;
  unitPrice: number;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  email: string;
  governorate: string;
  city: string;
  street: string;
  notes?: string;
}

export interface Order {
  id: string;
  createdAt: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  couponCode?: string;
  payment: PaymentMethod;
  /** Last 4 only — full PAN is never stored */
  cardLast4?: string;
  vodafoneNumber?: string;
  address: ShippingAddress;
  status: OrderStatus;
  userEmail?: string;
}

export interface User {
  email: string;
  name: string;
}

/** About/Story copy, editable from the admin panel. Bilingual, one field per locale. */
export interface AboutContent {
  titleEn: string;
  titleAr: string;
  leadEn: string;
  leadAr: string;
  sections: {
    id: string;
    n: string;
    titleEn: string;
    titleAr: string;
    bodyEn: string;
    bodyAr: string;
  }[];
  closingEn: string;
  closingAr: string;
}

export interface NotifyRequest {
  id: string;
  contact: string;
  productId?: string;
  createdAt: string;
  source: 'restock' | 'newsletter';
}
