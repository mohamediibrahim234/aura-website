import type { Order, OrderItem, Product } from '@/lib/types';
import type { Database } from './types';

type OrderRow = Database['public']['Tables']['orders']['Row'];
type OrderItemRow = Database['public']['Tables']['order_items']['Row'];

/**
 * Shape returned by the nested Supabase select used everywhere a full product is read
 * (`products.select('*, product_colours(*), product_sizes(*), product_variants(*)')`).
 * One query, no N+1 — Supabase resolves the three foreign-key joins into arrays.
 */
export interface DbProductRow {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  desc_en: string;
  desc_ar: string;
  price: number;
  category_slug: string;
  featured: boolean;
  product_colours: {
    id: string;
    name_en: string;
    name_ar: string;
    hex: string;
    image_url: string | null;
    sort_order: number;
  }[];
  product_sizes: { id: string; label: string; sort_order: number }[];
  product_variants: {
    id: string;
    colour_id: string;
    size_id: string;
    stock_quantity: number;
    price_override: number | null;
  }[];
}

export const PRODUCT_SELECT =
  'id, slug, name_en, name_ar, desc_en, desc_ar, price, category_slug, featured, ' +
  'product_colours(id, name_en, name_ar, hex, image_url, sort_order), ' +
  'product_sizes(id, label, sort_order), ' +
  'product_variants(id, colour_id, size_id, stock_quantity, price_override)';

/**
 * Maps a joined Supabase row onto the existing `Product` type, so every component that
 * already consumes `Product` (ShopClient, ProductClient, the admin forms) needs no
 * changes. Colour/size ids are now real UUIDs rather than the old slugs
 * (`'washed-black'`) — the stock map key format (`${colourId}:${sizeId}`) and every
 * helper in `src/lib/shop.ts` are opaque to that, so nothing downstream cares.
 *
 * Variant `price_override` is intentionally not folded into the returned `price` here —
 * this shape only ever backs a client-side ESTIMATE (cart display, coupon math before
 * submit). The authoritative total, override included, is computed server-side inside
 * `place_order` at checkout.
 */
export function mapDbProductToProduct(row: DbProductRow): Product {
  const stock: Record<string, number> = {};
  for (const v of row.product_variants) {
    stock[`${v.colour_id}:${v.size_id}`] = v.stock_quantity;
  }

  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    descEn: row.desc_en,
    descAr: row.desc_ar,
    price: row.price,
    category: row.category_slug,
    featured: row.featured,
    colours: [...row.product_colours]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => ({
        id: c.id,
        nameEn: c.name_en,
        nameAr: c.name_ar,
        hex: c.hex,
        image: c.image_url ?? '',
      })),
    sizes: [...row.product_sizes]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((s) => ({ id: s.id, label: s.label })),
    stock,
  };
}

/** Variant id for a given colour+size — the id place_order actually needs. */
export function variantIdFor(row: DbProductRow, colourId: string, sizeId: string) {
  return row.product_variants.find((v) => v.colour_id === colourId && v.size_id === sizeId)?.id;
}

/**
 * Maps a joined order + its order_items onto the existing `Order` type, so
 * AdminClient's orders tab and OrderClient's confirmation page need no further changes.
 *
 * `order.id` here is deliberately the customer-facing `order_number` ("AURA-XXXXX"), not
 * the database UUID — that was already what the old localStorage `Order.id` held, it is
 * what's shown to the customer, and it is what the confirmation page URL uses. The real
 * UUID primary key is only needed internally (e.g. the Realtime subscription filter),
 * and is available on the row this function is given, separately from its return value.
 */
export function mapDbOrderToOrder(row: OrderRow, itemRows: OrderItemRow[]): Order {
  const items: OrderItem[] = itemRows.map((i) => ({
    productId: i.variant_id ?? '',
    nameEn: i.name_en,
    nameAr: i.name_ar,
    image: i.image ?? '',
    colourNameEn: i.colour_name_en,
    colourNameAr: i.colour_name_ar,
    sizeLabel: i.size_label,
    qty: i.qty,
    unitPrice: i.unit_price,
  }));

  return {
    id: row.order_number,
    createdAt: row.created_at,
    items,
    subtotal: row.subtotal,
    discount: row.discount,
    shipping: row.shipping,
    total: row.total,
    couponCode: row.coupon_code ?? undefined,
    payment: row.payment_method,
    cardLast4: row.card_last4 ?? undefined,
    vodafoneNumber: row.vodafone_number ?? undefined,
    address: {
      fullName: row.full_name,
      phone: row.phone,
      email: row.email ?? '',
      governorate: row.governorate,
      city: row.city,
      street: row.street,
      notes: row.notes ?? undefined,
    },
    status: row.status,
    userEmail: row.email ?? undefined,
  };
}
