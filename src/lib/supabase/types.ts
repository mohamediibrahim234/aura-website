/**
 * Hand-written to match supabase/migrations/0001_init.sql exactly.
 *
 * Normally generated with `supabase gen types typescript --project-id <ref>`, which
 * needs the live project to exist. Once it does, regenerate this file and delete this
 * comment — the hand-written version is a stand-in, not a permanent choice.
 *
 * IMPORTANT, non-obvious: every Row shape below (`ProductRow`, `CouponRow`, etc.) is a
 * `type X = {...}` object literal, never `interface X {...}`. With this exact installed
 * version pairing (@supabase/supabase-js 2.112.3 / @supabase/postgrest-js), an
 * `interface` Row silently fails postgrest-js's internal `extends GenericSchema` check —
 * not with a type error at the Database declaration, but by making `.insert()`,
 * `.update()`, and `.select()` resolve to `never` on every single table, everywhere they
 * are used. A `type` object literal with the identical fields passes the same check
 * without issue. Confirmed by bisection against a minimal repro outside this file before
 * settling on this as the fix — it is not a style preference. If you add a table, use
 * `type`, not `interface`, for its Row/Insert/Update.
 */

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled';
export type PaymentMethod = 'visa' | 'vodafone';
export type CouponType = 'percent' | 'fixed';

export type CategoryRow = {
  slug: string;
  name_en: string;
  name_ar: string;
  sort_order: number;
}
export type CategoryInsert = Partial<CategoryRow> & Pick<CategoryRow, 'slug' | 'name_en' | 'name_ar'>;

export type ProductRow = {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  desc_en: string;
  desc_ar: string;
  price: number;
  category_slug: string;
  featured: boolean;
  created_at: string;
  updated_at: string;
}
export type ProductInsert = Partial<Omit<ProductRow, 'id' | 'created_at' | 'updated_at'>> &
  Pick<ProductRow, 'slug' | 'name_en' | 'name_ar' | 'price' | 'category_slug'>;
export type ProductUpdate = Partial<Omit<ProductRow, 'id' | 'created_at' | 'updated_at'>>;

export type ProductColourRow = {
  id: string;
  product_id: string;
  name_en: string;
  name_ar: string;
  hex: string;
  image_url: string | null;
  sort_order: number;
}
export type ProductColourInsert = Partial<Omit<ProductColourRow, 'id'>> &
  Pick<ProductColourRow, 'product_id' | 'name_en' | 'name_ar' | 'hex'>;
export type ProductColourUpdate = Partial<Omit<ProductColourRow, 'id'>>;

export type ProductSizeRow = {
  id: string;
  product_id: string;
  label: string;
  sort_order: number;
}
export type ProductSizeInsert = Partial<Omit<ProductSizeRow, 'id'>> &
  Pick<ProductSizeRow, 'product_id' | 'label'>;
export type ProductSizeUpdate = Partial<Omit<ProductSizeRow, 'id'>>;

export type ProductVariantRow = {
  id: string;
  product_id: string;
  colour_id: string;
  size_id: string;
  sku: string | null;
  stock_quantity: number;
  price_override: number | null;
}
export type ProductVariantInsert = Partial<Omit<ProductVariantRow, 'id'>> &
  Pick<ProductVariantRow, 'product_id' | 'colour_id' | 'size_id'>;
export type ProductVariantUpdate = Partial<Omit<ProductVariantRow, 'id'>>;

export type ProductImageRow = {
  id: string;
  product_id: string;
  colour_id: string | null;
  url: string;
  sort_order: number;
}
export type ProductImageInsert = Partial<Omit<ProductImageRow, 'id'>> &
  Pick<ProductImageRow, 'product_id' | 'url'>;

export type CouponRow = {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  expires_at: string | null;
  usage_limit: number | null;
  used_count: number;
  active: boolean;
}
export type CouponInsert = Partial<Omit<CouponRow, 'id'>> & Pick<CouponRow, 'code' | 'type' | 'value'>;
export type CouponUpdate = Partial<Omit<CouponRow, 'id'>>;

export type SocialLinkRow = {
  id: string;
  label: string;
  url: string;
  icon: string;
  sort_order: number;
}
export type SocialLinkInsert = Partial<Omit<SocialLinkRow, 'id'>> &
  Pick<SocialLinkRow, 'label' | 'url' | 'icon'>;
export type SocialLinkUpdate = Partial<Omit<SocialLinkRow, 'id'>>;

export type OrderRow = {
  id: string;
  order_number: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon_code: string | null;
  payment_method: PaymentMethod;
  card_last4: string | null;
  vodafone_number: string | null;
  full_name: string;
  phone: string;
  email: string | null;
  governorate: string;
  city: string;
  street: string;
  notes: string | null;
  user_id: string | null;
  paymob_order_id: string | null;
  paymob_transaction_id: string | null;
  created_at: string;
}
export type OrderUpdate = Partial<Omit<OrderRow, 'id' | 'created_at'>>;

export type OrderItemRow = {
  id: string;
  order_id: string;
  variant_id: string | null;
  name_en: string;
  name_ar: string;
  image: string | null;
  colour_name_en: string;
  colour_name_ar: string;
  size_label: string;
  qty: number;
  unit_price: number;
}

/**
 * postgrest-js's `GenericTable` requires a `Relationships` array on every table entry —
 * it's what lets a select string's embedded-resource syntax (`product_colours(...)`) get
 * auto-typed. Omitting it entirely (rather than supplying an empty array) makes the
 * whole table fail to structurally match `GenericTable`, which is what was silently
 * collapsing every Row/Insert/Update to `never` above. Left empty here since the joined
 * reads in this codebase are cast explicitly (`as unknown as DbProductRow[]`, see
 * mappers.ts) rather than relying on postgrest-js to infer nested-select shapes.
 */
type NoRelationships = { Relationships: [] };

export interface Database {
  public: {
    Tables: {
      categories: { Row: CategoryRow; Insert: CategoryInsert; Update: Partial<CategoryRow> } & NoRelationships;
      products: { Row: ProductRow; Insert: ProductInsert; Update: ProductUpdate } & NoRelationships;
      product_colours: {
        Row: ProductColourRow;
        Insert: ProductColourInsert;
        Update: ProductColourUpdate;
      } & NoRelationships;
      product_sizes: {
        Row: ProductSizeRow;
        Insert: ProductSizeInsert;
        Update: ProductSizeUpdate;
      } & NoRelationships;
      product_variants: {
        Row: ProductVariantRow;
        Insert: ProductVariantInsert;
        Update: ProductVariantUpdate;
      } & NoRelationships;
      product_images: {
        Row: ProductImageRow;
        Insert: ProductImageInsert;
        Update: Partial<ProductImageRow>;
      } & NoRelationships;
      coupons: { Row: CouponRow; Insert: CouponInsert; Update: CouponUpdate } & NoRelationships;
      social_links: {
        Row: SocialLinkRow;
        Insert: SocialLinkInsert;
        Update: SocialLinkUpdate;
      } & NoRelationships;
      orders: { Row: OrderRow; Insert: Partial<OrderRow>; Update: OrderUpdate } & NoRelationships;
      order_items: {
        Row: OrderItemRow;
        Insert: Partial<OrderItemRow>;
        Update: Partial<OrderItemRow>;
      } & NoRelationships;
    };
    Views: Record<string, never>;
    Functions: {
      place_order: {
        Args: { payload: Record<string, unknown> };
        Returns: PlaceOrderResult;
      };
      cancel_order_and_restock: { Args: { p_order_id: string }; Returns: undefined };
      mark_order_paid: {
        Args: { p_order_id: string; p_transaction_id: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export interface PlaceOrderResult {
  orderId: string;
  orderNumber: string;
  total: number;
}

/** What place_order's `payload.items[]` expects — see supabase/migrations/0001_init.sql. */
export interface PlaceOrderItem {
  variantId: string;
  qty: number;
  nameEn: string;
  nameAr: string;
  image: string | null;
  colourNameEn: string;
  colourNameAr: string;
  sizeLabel: string;
}

export interface PlaceOrderPayload {
  items: PlaceOrderItem[];
  discount: number;
  shipping: number;
  couponCode: string | null;
  paymentMethod: PaymentMethod;
  cardLast4: string | null;
  vodafoneNumber: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  governorate: string;
  city: string;
  street: string;
  notes: string | null;
  userId: string | null;
}
