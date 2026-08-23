import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/server/auth';
import { adminClient } from '@/lib/supabase/server';
import { PRODUCT_SELECT, mapDbProductToProduct, type DbProductRow } from '@/lib/supabase/mappers';
import type { Product } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const admin = await currentAdmin();
  return admin ? null : NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}

/**
 * The shop grid, product detail, home (featured), cart and checkout pages all read
 * products as ISR-cached Server Components (`revalidate = 60`). Without this, a product
 * saved or deleted here would not show up on the storefront for up to 60 seconds — a
 * regression from the old localStorage version, where an admin edit was visible
 * instantly. `'layout'` invalidates every page nested under each locale's root layout,
 * rather than needing to enumerate every route that happens to render a product.
 */
function revalidateStorefront() {
  // The route PATTERN, not a resolved path: `revalidatePath('/en', 'layout')` looked
  // right and built without complaint, but silently revalidated nothing — confirmed by
  // fetching /en/shop repeatedly after a save and watching the new product never
  // appear. Next.js's 'layout' type wants the literal dynamic segment as written on
  // disk (`src/app/[locale]/layout.tsx` -> `/[locale]`); it then covers every locale in
  // one call, not one call per resolved locale.
  revalidatePath('/[locale]', 'layout');
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { data, error } = await adminClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    products: ((data ?? []) as unknown as DbProductRow[]).map(mapDbProductToProduct),
  });
}

/**
 * Create or update a product from the admin form's full `Product` object — colours,
 * sizes and the stock map all arrive together, exactly as the editor holds them
 * in-memory, rather than as separate CRUD calls per colour/size/variant.
 *
 * This function diffs the incoming colours/sizes against what already exists in the
 * database (by id) and inserts/updates/deletes accordingly. A brand-new product, or a
 * brand-new colour/size added during this edit, arrives with a client-generated id that
 * matches nothing in the database — those are treated as inserts, and the freshly
 * generated real ids are used to build the id maps that `product_variants` rows need.
 * Deleting a colour or size cascades its variants automatically (see the migration).
 */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let p: Product;
  try {
    p = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (!p.nameEn?.trim() || !p.nameAr?.trim()) {
    return NextResponse.json({ error: 'Name (EN/AR) is required.' }, { status: 400 });
  }

  const db = adminClient();
  const isNew = !p.id;

  // ── 1. the product row itself ──────────────────────────────────────────
  const productFields = {
    slug: p.slug || p.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
    name_en: p.nameEn,
    name_ar: p.nameAr,
    desc_en: p.descEn ?? '',
    desc_ar: p.descAr ?? '',
    price: p.price,
    category_slug: p.category,
    featured: !!p.featured,
  };

  let productId = p.id;
  if (isNew) {
    const { data, error } = await db.from('products').insert(productFields).select('id').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    productId = data.id;
  } else {
    const { error } = await db.from('products').update(productFields).eq('id', productId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // ── 2. sizes: diff by id, capture real ids for anything newly inserted ──
  const { data: existingSizes } = await db
    .from('product_sizes')
    .select('id')
    .eq('product_id', productId);
  const existingSizeIds = new Set((existingSizes ?? []).map((s) => s.id));

  const sizesToDelete = (existingSizes ?? []).filter((s) => !p.sizes.some((x) => x.id === s.id));
  if (sizesToDelete.length) {
    await db.from('product_sizes').delete().in('id', sizesToDelete.map((s) => s.id));
  }

  const sizeIdMap = new Map<string, string>();
  for (let i = 0; i < p.sizes.length; i++) {
    const s = p.sizes[i];
    if (existingSizeIds.has(s.id)) {
      await db.from('product_sizes').update({ label: s.label, sort_order: i }).eq('id', s.id);
      sizeIdMap.set(s.id, s.id);
    }
  }
  const newSizes = p.sizes.filter((s) => !existingSizeIds.has(s.id));
  if (newSizes.length) {
    const { data: inserted, error } = await db
      .from('product_sizes')
      .insert(
        newSizes.map((s) => ({
          product_id: productId,
          label: s.label,
          sort_order: p.sizes.findIndex((x) => x.id === s.id),
        }))
      )
      .select('id');
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    newSizes.forEach((s, i) => sizeIdMap.set(s.id, inserted![i].id));
  }

  // ── 3. colours: same pattern, plus the swatch/card image URL ────────────
  const { data: existingColours } = await db
    .from('product_colours')
    .select('id')
    .eq('product_id', productId);
  const existingColourIds = new Set((existingColours ?? []).map((c) => c.id));

  const coloursToDelete = (existingColours ?? []).filter(
    (c) => !p.colours.some((x) => x.id === c.id)
  );
  if (coloursToDelete.length) {
    await db.from('product_colours').delete().in('id', coloursToDelete.map((c) => c.id));
  }

  const colourIdMap = new Map<string, string>();
  for (const c of p.colours) {
    if (existingColourIds.has(c.id)) {
      await db
        .from('product_colours')
        .update({
          name_en: c.nameEn,
          name_ar: c.nameAr,
          hex: c.hex,
          image_url: c.image,
          sort_order: p.colours.findIndex((x) => x.id === c.id),
        })
        .eq('id', c.id);
      colourIdMap.set(c.id, c.id);
    }
  }
  const newColours = p.colours.filter((c) => !existingColourIds.has(c.id));
  if (newColours.length) {
    const { data: inserted, error } = await db
      .from('product_colours')
      .insert(
        newColours.map((c) => ({
          product_id: productId,
          name_en: c.nameEn,
          name_ar: c.nameAr,
          hex: c.hex,
          image_url: c.image,
          sort_order: p.colours.findIndex((x) => x.id === c.id),
        }))
      )
      .select('id');
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    newColours.forEach((c, i) => colourIdMap.set(c.id, inserted![i].id));
  }

  // ── 4. variants: upsert stock for every (colour, size) pair the form has an entry
  // for, translated through the id maps built above. `unique(colour_id, size_id)`
  // makes this a single upsert rather than a separate insert-vs-update branch.
  const variantRows = p.colours.flatMap((c) =>
    p.sizes
      .filter((s) => `${c.id}:${s.id}` in p.stock)
      .map((s) => ({
        product_id: productId,
        colour_id: colourIdMap.get(c.id)!,
        size_id: sizeIdMap.get(s.id)!,
        stock_quantity: Math.max(0, p.stock[`${c.id}:${s.id}`] ?? 0),
      }))
  );
  if (variantRows.length) {
    const { error } = await db
      .from('product_variants')
      .upsert(variantRows, { onConflict: 'colour_id,size_id' });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const { data: full, error: readError } = await db
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('id', productId)
    .single();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });

  revalidateStorefront();
  return NextResponse.json({ product: mapDbProductToProduct(full as unknown as DbProductRow) });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await req.json().catch(() => ({ id: null }));
  if (!id) return NextResponse.json({ error: 'No product selected.' }, { status: 400 });

  // Cascades to product_colours/product_sizes/product_variants/product_images.
  // order_items.variant_id references product_variants with no cascade, so past orders
  // keep their own copy of the name/colour/size/price and are unaffected.
  const { error } = await adminClient().from('products').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidateStorefront();
  return NextResponse.json({ ok: true });
}
