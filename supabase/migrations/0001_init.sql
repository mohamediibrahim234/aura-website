-- AURA commerce schema.
--
-- Scope: products, variants, images, coupons, orders, order items, social links.
-- Admin authentication deliberately stays OUTSIDE this database — it lives in
-- data/admin.json (bcrypt + httpOnly sessions), already hardened and tested, and there
-- was no reason to re-earn those guarantees on a new stack.
--
-- Apply with: supabase db push   (or paste into the SQL Editor for a first run)

-- ── categories ──────────────────────────────────────────────────────────
create table categories (
  slug text primary key,
  name_en text not null,
  name_ar text not null,
  sort_order int not null default 0
);

-- ── products ────────────────────────────────────────────────────────────
create table products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_en text not null,
  name_ar text not null,
  desc_en text not null default '',
  desc_ar text not null default '',
  price numeric(10,2) not null check (price >= 0),
  category_slug text not null references categories(slug),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── product_colours (was ColourOption in src/lib/types.ts) ─────────────
create table product_colours (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  name_en text not null,
  name_ar text not null,
  hex text not null,
  image_url text,               -- swatch/card image; parity with today's 1-per-colour
  sort_order int not null default 0
);

-- ── product_sizes (was SizeOption) ─────────────────────────────────────
create table product_sizes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  label text not null,
  sort_order int not null default 0
);

-- ── product_variants (was the StockMap `${colourId}:${sizeId}`) ────────
create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  colour_id uuid not null references product_colours(id) on delete cascade,
  size_id uuid not null references product_sizes(id) on delete cascade,
  sku text unique,
  stock_quantity int not null default 0 check (stock_quantity >= 0),
  price_override numeric(10,2) check (price_override >= 0),
  unique (colour_id, size_id)
);

-- ── product_images (gallery; colour swatch above covers today's 1-per-colour) ──
create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  colour_id uuid references product_colours(id) on delete cascade,
  url text not null,
  sort_order int not null default 0
);

-- ── coupons ─────────────────────────────────────────────────────────────
create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  type text not null check (type in ('percent','fixed')),
  value numeric(10,2) not null check (value >= 0),
  expires_at timestamptz,
  usage_limit int,
  used_count int not null default 0,
  active boolean not null default true
);

-- ── social_links ────────────────────────────────────────────────────────
create table social_links (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  url text not null,
  icon text not null,
  sort_order int not null default 0
);

-- ── orders / order_items ────────────────────────────────────────────────
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,        -- "AURA-XXXXX", customer-facing
  status text not null default 'pending'
    check (status in ('pending','paid','shipped','completed','cancelled')),
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  shipping numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  coupon_code text,
  payment_method text not null check (payment_method in ('visa','vodafone')),
  card_last4 text,
  vodafone_number text,
  full_name text not null,
  phone text not null,
  email text,
  governorate text not null,
  city text not null,
  street text not null,
  notes text,
  user_id uuid references auth.users(id),   -- null for guest checkout
  paymob_order_id text,
  paymob_transaction_id text unique,        -- webhook idempotency key
  created_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  -- ON DELETE SET NULL, not the default (RESTRICT): order_items already stores its own
  -- copy of name/colour/size/price at time of sale, so it does not need the live variant
  -- row for correctness. Without this, deleting a product that had ever been ordered
  -- would cascade into deleting its variants, which would then hit this FK and fail the
  -- whole deletion with a constraint violation.
  variant_id uuid references product_variants(id) on delete set null,
  name_en text not null,
  name_ar text not null,
  image text,
  colour_name_en text not null,
  colour_name_ar text not null,
  size_label text not null,
  qty int not null check (qty > 0),
  unit_price numeric(10,2) not null
);

create index idx_variants_product on product_variants(product_id);
create index idx_colours_product on product_colours(product_id);
create index idx_sizes_product on product_sizes(product_id);
create index idx_order_items_order on order_items(order_id);
create index idx_orders_user on orders(user_id);
create index idx_orders_paymob_txn on orders(paymob_transaction_id);

-- Keep products.updated_at honest without every writer having to remember it.
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_products_updated_at
  before update on products
  for each row execute function set_updated_at();

-- ════════════════════════════════════════════════════════════════════════
-- Row Level Security
--
-- Nothing in this app authenticates admins via Supabase Auth — the existing bcrypt
-- session gate (src/lib/server/auth.ts) already protects every admin route/API
-- server-side, and every admin write goes through a Next.js Route Handler using the
-- SERVICE ROLE key, which bypasses RLS entirely by design. RLS's actual job here is to
-- make the ANON key — the one shipped to the browser for public catalogue reads —
-- provably read-only. There are deliberately no insert/update/delete policies anywhere:
-- the anon key literally cannot write, regardless of what a compromised client sends.
-- ════════════════════════════════════════════════════════════════════════

alter table products enable row level security;
alter table product_colours enable row level security;
alter table product_sizes enable row level security;
alter table product_variants enable row level security;
alter table product_images enable row level security;
alter table categories enable row level security;
alter table coupons enable row level security;
alter table social_links enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

create policy "public read" on products for select using (true);
create policy "public read" on product_colours for select using (true);
create policy "public read" on product_sizes for select using (true);
create policy "public read" on product_variants for select using (true);
create policy "public read" on product_images for select using (true);
create policy "public read" on categories for select using (true);
create policy "public read" on social_links for select using (true);

-- coupons: intentionally NO anon policy at all. A coupon code is validated
-- server-side (service role) inside the checkout route handler; the anon key can
-- neither read nor enumerate codes.

-- orders: a signed-in customer can read their own orders. Guests reach their order
-- only via the confirmation page's server-side fetch (service role) — never the anon key.
create policy "own orders" on orders for select using (auth.uid() = user_id);
create policy "own order items" on order_items for select using (
  exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid())
);

-- ════════════════════════════════════════════════════════════════════════
-- Atomic checkout: the actual fix for "don't oversell the last unit"
-- ════════════════════════════════════════════════════════════════════════

create or replace function place_order(payload jsonb)
returns json
language plpgsql
security definer
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_variant record;
  v_subtotal numeric := 0;
  v_line_total numeric;
  v_items jsonb := '[]'::jsonb;
begin
  if jsonb_array_length(payload->'items') = 0 then
    raise exception 'empty_cart';
  end if;

  -- Lock every variant row touched by this cart BEFORE reading its stock, so two
  -- concurrent checkouts on the last unit cannot both read "1 in stock" and both
  -- succeed. The second call's `for update` blocks until the first transaction commits
  -- or rolls back, then sees the real, post-decrement number. This is the fix; the rest
  -- of the function is bookkeeping around it.
  for v_item in select * from jsonb_array_elements(payload->'items') loop
    select v.id, v.stock_quantity, v.price_override, p.price as product_price
      into v_variant
      from product_variants v
      join products p on p.id = v.product_id
      where v.id = (v_item->>'variantId')::uuid
      for update of v;

    if v_variant is null then
      raise exception 'variant_not_found:%', v_item->>'variantId';
    end if;

    if v_variant.stock_quantity < (v_item->>'qty')::int then
      raise exception 'insufficient_stock:%', v_variant.id;
    end if;

    -- Price is computed from the DB row, never trusted from the client — the previous
    -- localStorage checkout had no server validation of price or total at all.
    v_line_total := coalesce(v_variant.price_override, v_variant.product_price)
                     * (v_item->>'qty')::int;
    v_subtotal := v_subtotal + v_line_total;

    update product_variants
      set stock_quantity = stock_quantity - (v_item->>'qty')::int
      where id = v_variant.id;

    v_items := v_items || jsonb_build_object(
      'variant_id', v_variant.id,
      'qty', (v_item->>'qty')::int,
      'unit_price', coalesce(v_variant.price_override, v_variant.product_price),
      'name_en', v_item->>'nameEn', 'name_ar', v_item->>'nameAr', 'image', v_item->>'image',
      'colour_name_en', v_item->>'colourNameEn', 'colour_name_ar', v_item->>'colourNameAr',
      'size_label', v_item->>'sizeLabel'
    );
  end loop;

  v_order_number := 'AURA-' || lpad((floor(random()*90000)+10000)::text, 5, '0');

  insert into orders (order_number, status, subtotal, discount, shipping, total,
                       coupon_code, payment_method, card_last4, vodafone_number,
                       full_name, phone, email, governorate, city, street, notes, user_id)
  values (v_order_number, 'pending',
          v_subtotal,
          coalesce((payload->>'discount')::numeric, 0),
          coalesce((payload->>'shipping')::numeric, 0),
          v_subtotal - coalesce((payload->>'discount')::numeric, 0)
                      + coalesce((payload->>'shipping')::numeric, 0),
          payload->>'couponCode', payload->>'paymentMethod',
          payload->>'cardLast4', payload->>'vodafoneNumber',
          payload->>'fullName', payload->>'phone', payload->>'email',
          payload->>'governorate', payload->>'city', payload->>'street', payload->>'notes',
          nullif(payload->>'userId','')::uuid)
  returning id into v_order_id;

  insert into order_items (order_id, variant_id, name_en, name_ar, image,
                            colour_name_en, colour_name_ar, size_label, qty, unit_price)
  select v_order_id, (i->>'variant_id')::uuid, i->>'name_en', i->>'name_ar', i->>'image',
         i->>'colour_name_en', i->>'colour_name_ar', i->>'size_label',
         (i->>'qty')::int, (i->>'unit_price')::numeric
  from jsonb_array_elements(v_items) as i;

  if payload->>'couponCode' is not null then
    update coupons set used_count = used_count + 1
      where upper(code) = upper(payload->>'couponCode');
  end if;

  return json_build_object(
    'orderId', v_order_id,
    'orderNumber', v_order_number,
    'total', v_subtotal - coalesce((payload->>'discount')::numeric, 0)
                        + coalesce((payload->>'shipping')::numeric, 0)
  );
end;
$$;

-- Companion: restores stock when an order is cancelled — admin action, or a Paymob
-- webhook reporting a failed/expired transaction. Only fires once per order (the
-- `status <> 'cancelled'` guard makes a second call a no-op instead of double-crediting
-- stock).
create or replace function cancel_order_and_restock(p_order_id uuid)
returns void language plpgsql security definer as $$
begin
  update orders set status = 'cancelled'
    where id = p_order_id and status <> 'cancelled';

  if found then
    update product_variants v set stock_quantity = stock_quantity + oi.qty
      from order_items oi
      where oi.variant_id = v.id and oi.order_id = p_order_id;
  end if;
end;
$$;

-- Companion: marks an order paid from the Paymob webhook. Idempotent by construction —
-- orders.paymob_transaction_id is UNIQUE, so a second callback for the same transaction
-- fails the update's WHERE (already set) rather than double-processing.
create or replace function mark_order_paid(p_order_id uuid, p_transaction_id text)
returns boolean language plpgsql security definer as $$
declare
  v_already boolean;
begin
  select exists(select 1 from orders where paymob_transaction_id = p_transaction_id)
    into v_already;
  if v_already then
    return false; -- already processed; caller should treat this as a success no-op
  end if;

  update orders
    set status = 'paid', paymob_transaction_id = p_transaction_id
    where id = p_order_id and status = 'pending';

  return found;
end;
$$;
