import type { CartLine, Coupon, Product } from './types';
import { FREE_SHIPPING_OVER, SHIPPING_FLAT } from './seed';
import type { Locale } from './i18n';

export const stockFor = (p: Product, colourId: string, sizeId: string) =>
  p.stock[`${colourId}:${sizeId}`] ?? 0;

export const totalStock = (p: Product) => Object.values(p.stock).reduce((a, b) => a + b, 0);

export const isSoldOut = (p: Product) => totalStock(p) === 0;

export const colourStock = (p: Product, colourId: string) =>
  p.sizes.reduce((a, s) => a + stockFor(p, colourId, s.id), 0);

export function productName(p: Product, locale: Locale) {
  return locale === 'ar' ? p.nameAr : p.nameEn;
}

/** Arabic-Indic digits read as native in RTL; Latin digits look imported. */
export function formatPrice(amount: number, locale: Locale) {
  const n = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
    maximumFractionDigits: 0,
  }).format(amount);
  return locale === 'ar' ? `${n} ج.م` : `${n} EGP`;
}

export function shippingFor(subtotalAfterDiscount: number) {
  if (subtotalAfterDiscount <= 0) return 0;
  return subtotalAfterDiscount >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FLAT;
}

export type CouponError = 'invalid' | 'expired' | 'usedUp' | null;

export function validateCoupon(code: string, coupons: Coupon[]): { coupon: Coupon | null; error: CouponError } {
  const c = coupons.find((x) => x.code.toUpperCase() === code.trim().toUpperCase() && x.active);
  if (!c) return { coupon: null, error: 'invalid' };
  if (c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()) return { coupon: null, error: 'expired' };
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return { coupon: null, error: 'usedUp' };
  return { coupon: c, error: null };
}

export function discountFor(subtotal: number, coupon: Coupon | null) {
  if (!coupon) return 0;
  const raw = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  return Math.min(Math.round(raw), subtotal);
}

export interface ResolvedLine {
  line: CartLine;
  product: Product;
  colour: Product['colours'][number];
  size: Product['sizes'][number];
  max: number;
  lineTotal: number;
}

export function resolveLines(lines: CartLine[], products: Product[]): ResolvedLine[] {
  const out: ResolvedLine[] = [];
  for (const line of lines) {
    const product = products.find((p) => p.id === line.productId);
    if (!product) continue;
    const colour = product.colours.find((c) => c.id === line.colourId);
    const size = product.sizes.find((s) => s.id === line.sizeId);
    if (!colour || !size) continue;
    out.push({
      line,
      product,
      colour,
      size,
      max: stockFor(product, colour.id, size.id),
      lineTotal: product.price * line.qty,
    });
  }
  return out;
}

export function cartTotals(resolved: ResolvedLine[], coupon: Coupon | null) {
  const subtotal = resolved.reduce((a, r) => a + r.lineTotal, 0);
  const discount = discountFor(subtotal, coupon);
  const shipping = shippingFor(subtotal - discount);
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

export function cartCount(lines: CartLine[]) {
  return lines.reduce((a, l) => a + l.qty, 0);
}

/** Egyptian mobile: 010/011/012/015 + 8 digits, tolerant of +20 and spaces. */
export function isValidEgyptPhone(v: string) {
  const s = v.replace(/[\s-]/g, '').replace(/^\+?20/, '0');
  return /^01[0125]\d{8}$/.test(s);
}

export function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

export function orderNumber() {
  const n = Math.floor(Math.random() * 90000) + 10000;
  return `AURA-${n}`;
}
