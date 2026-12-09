-- ════════════════════════════════════════════════════════════════════════
-- Security hardening for the checkout / payment functions.
--
-- 1. Postgres grants EXECUTE on new functions to PUBLIC, and Supabase exposes every
--    function in `public` over /rest/v1/rpc/* to the anon key (which ships in the JS
--    bundle). place_order, cancel_order_and_restock and mark_order_paid are SECURITY
--    DEFINER, so anyone could have marked their own order paid, placed an order with an
--    arbitrary discount, or restocked a shipped order. Only the server (service_role:
--    /api/checkout, the admin API and the Paymob Edge Functions) may call them now.
--
-- 2. SECURITY DEFINER functions get a fixed search_path so a caller cannot shadow a
--    table or operator with an object in another schema.
--
-- 3. place_order is redefined with:
--    - an unguessable order number (48 random bits instead of 5 digits). The order
--      number is the only key for the order page and /api/orders/lookup, so with 90,000
--      possibilities every customer's name, phone and address could be enumerated.
--    - discount / shipping validated rather than taken on trust (defence in depth: the
--      only remaining caller is /api/checkout, which computes both server-side).
-- ════════════════════════════════════════════════════════════════════════

create or replace function place_order(payload jsonb)
returns json
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_variant record;
  v_subtotal numeric := 0;
  v_line_total numeric;
  v_items jsonb := '[]'::jsonb;
  v_discount numeric := coalesce((payload->>'discount')::numeric, 0);
  v_shipping numeric := coalesce((payload->>'shipping')::numeric, 0);
begin
  if jsonb_array_length(payload->'items') = 0 then
    raise exception 'empty_cart';
  end if;

  -- Lock every variant row before reading its stock (see 0001 for the full rationale).
  for v_item in select * from jsonb_array_elements(payload->'items') loop
    if (v_item->>'qty')::int < 1 then
      raise exception 'invalid_qty';
    end if;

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

  if v_discount < 0 or v_discount > v_subtotal or v_shipping < 0 then
    raise exception 'invalid_totals';
  end if;

  -- 12 hex chars from a v4 UUID (all random bits) → 2^48 possibilities.
  v_order_number := 'AURA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into orders (order_number, status, subtotal, discount, shipping, total,
                       coupon_code, payment_method, card_last4, vodafone_number,
                       full_name, phone, email, governorate, city, street, notes, user_id)
  values (v_order_number, 'pending',
          v_subtotal, v_discount, v_shipping, v_subtotal - v_discount + v_shipping,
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

  -- Exact match only (no LIKE wildcards): the route passes the coupon's stored code.
  if payload->>'couponCode' is not null then
    update coupons set used_count = used_count + 1
      where upper(code) = upper(payload->>'couponCode');
  end if;

  return json_build_object(
    'orderId', v_order_id,
    'orderNumber', v_order_number,
    'total', v_subtotal - v_discount + v_shipping
  );
end;
$$;

-- cancel_order_and_restock keeps its behaviour (the admin panel may cancel a paid order
-- as a refund). The Paymob webhook itself only cancels orders that are still pending.
alter function cancel_order_and_restock(uuid) set search_path = public, pg_temp;
alter function mark_order_paid(uuid, text) set search_path = public, pg_temp;
alter function set_updated_at() set search_path = public, pg_temp;

revoke execute on function place_order(jsonb)                 from public, anon, authenticated;
revoke execute on function cancel_order_and_restock(uuid)     from public, anon, authenticated;
revoke execute on function mark_order_paid(uuid, text)        from public, anon, authenticated;
grant  execute on function place_order(jsonb)                 to service_role;
grant  execute on function cancel_order_and_restock(uuid)     to service_role;
grant  execute on function mark_order_paid(uuid, text)        to service_role;
