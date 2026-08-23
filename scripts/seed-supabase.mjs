/**
 * One-time seed: ports the demo catalogue from src/lib/seed.ts into Supabase, so the
 * migrated storefront isn't empty on first load.
 *
 *   node scripts/seed-supabase.mjs            # skip products that already exist (by slug)
 *   node scripts/seed-supabase.mjs --reset     # wipe products/coupons/socials first
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local
 * (loaded here directly — this runs outside Next.js, so nothing auto-loads it).
 */
import { readFileSync } from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

for (const line of readFileSync(path.join(process.cwd(), '.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}
const supabase = createClient(url, serviceKey);
const reset = process.argv.includes('--reset');

const SIZES_HOODIE = ['S', 'M', 'L', 'XL', 'XXL'];
const SIZES_TEE = ['S', 'M', 'L', 'XL'];

const categories = [
  { slug: 'hoodies', name_en: 'Hoodies', name_ar: 'هوديز', sort_order: 0 },
  { slug: 'tees', name_en: 'T-Shirts', name_ar: 'تي شيرت', sort_order: 1 },
];

// Faithful port of src/lib/seed.ts — same slugs, prices, copy, colours, stock.
const products = [
  {
    slug: 'flame-hoodie', name_en: 'Flame Hoodie', name_ar: 'هودي الشعلة',
    desc_en: 'Acid-washed heavyweight fleece with the AURA flame logo screened across the chest. Oversized fit, double-layer hood, kangaroo pocket and ribbed cuffs. Every piece washes down slightly differently, so no two are identical.',
    desc_ar: 'صوف ثقيل بغسلة أسيد مع شعار AURA باللهب مطبوع على الصدر. قَصّة واسعة، كابيوشن بطبقتين، جيب أمامي وأساور مضلعة. كل قطعة تُغسل بشكل مختلف قليلًا، فلا توجد قطعتان متطابقتان.',
    price: 2890, category_slug: 'hoodies', featured: true, sizes: SIZES_HOODIE,
    colours: [{ name_en: 'Washed Black', name_ar: 'أسود مغسول', hex: '#3A3A3C', image_url: '/images/aura-hoodie-real.webp',
      stock: { S: 5, M: 11, L: 14, XL: 8, XXL: 3 } }],
  },
  {
    slug: 'flame-tee', name_en: 'Flame Tee', name_ar: 'تي شيرت الشعلة',
    desc_en: 'The flame logo on an acid-washed heavyweight tee. Boxy, drop-shouldered, with a thick ribbed collar that holds its shape. Cut from the same washed cotton as the hoodie.',
    desc_ar: 'شعار اللهب على تي شيرت ثقيل بغسلة أسيد. قَصّة واسعة بأكتاف منسدلة، وياقة مضلعة سميكة تحافظ على شكلها. من نفس القطن المغسول المستخدم في الهودي.',
    price: 1490, category_slug: 'tees', featured: true, sizes: SIZES_TEE,
    colours: [{ name_en: 'Washed Black', name_ar: 'أسود مغسول', hex: '#3A3A3C', image_url: '/images/aura-tshirt-real.webp',
      stock: { S: 6, M: 13, L: 15, XL: 7 } }],
  },
  {
    slug: 'nocturne-hoodie', name_en: 'Nocturne Hoodie', name_ar: 'هودي نوكتيرن',
    desc_en: '420gsm brushed loopback cotton in deep charcoal. Relaxed boxy fit with dropped shoulders, ribbed cuffs and hem, and solid brass aglets on flat drawcords. Tonal embroidered mark at the left chest.',
    desc_ar: 'قطن لوب باك مفرَّش بوزن ٤٢٠ جرام بلون فحمي غامق. قَصّة واسعة بأكتاف منسدلة، أساور وحاشية مضلعة، وأطراف أربطة من النحاس الخالص. تطريز بنفس اللون على الصدر الأيسر.',
    price: 2450, category_slug: 'hoodies', featured: true, sizes: SIZES_HOODIE,
    colours: [
      { name_en: 'Charcoal', name_ar: 'فحمي', hex: '#232326', image_url: '/products/hoodie-black.webp',
        stock: { S: 4, M: 9, L: 12, XL: 6, XXL: 2 } },
      { name_en: 'Bone', name_ar: 'عظمي', hex: '#E4DED2', image_url: '/products/hoodie-bone.webp',
        stock: { S: 3, M: 7, L: 5, XL: 0, XXL: 0 } },
    ],
  },
  {
    slug: 'dust-hoodie', name_en: 'Dust Hoodie', name_ar: 'هودي داست',
    desc_en: 'The Nocturne body in washed olive. Garment-dyed after construction so the seams pull a shade deeper than the panels — every piece ages slightly differently.',
    desc_ar: 'نفس جسم نوكتيرن بلون زيتوني مغسول. مصبوغ بعد التجميع فتظهر الحياكة أغمق قليلًا من القماش — كل قطعة تتعتّق بشكل مختلف.',
    price: 2450, category_slug: 'hoodies', featured: true, sizes: SIZES_HOODIE,
    colours: [{ name_en: 'Washed Olive', name_ar: 'زيتوني مغسول', hex: '#7A7C55', image_url: '/products/hoodie-olive.webp',
      stock: { S: 2, M: 6, L: 8, XL: 4, XXL: 1 } }],
  },
  {
    slug: 'vault-zip-hoodie', name_en: 'Vault Zip Hoodie', name_ar: 'هودي فولت بسحّاب',
    desc_en: 'Full-zip in dark chocolate with an unplated brass puller that patinas with wear. Double-layer hood, heavier ribbing at the cuff to hold shape.',
    desc_ar: 'هودي بسحّاب كامل بلون بني داكن مع سحّاب نحاسي غير مطلي يتعتّق مع الاستخدام. كابيوشن بطبقتين، وأساور مضلعة أثقل للحفاظ على الشكل.',
    price: 2790, category_slug: 'hoodies', featured: true, sizes: SIZES_HOODIE,
    colours: [{ name_en: 'Chocolate', name_ar: 'شوكولاتة', hex: '#4A342A', image_url: '/products/hoodie-choc.webp',
      stock: { S: 1, M: 4, L: 6, XL: 3, XXL: 0 } }],
  },
  {
    slug: 'halo-hoodie', name_en: 'Halo Hoodie', name_ar: 'هودي هالو',
    desc_en: 'Bone colourway of the Nocturne body, undyed at the cord so the drawstrings sit a half-tone warmer than the fleece.',
    desc_ar: 'نسخة عظمية من جسم نوكتيرن، بأربطة غير مصبوغة تميل للدفء بدرجة نصفية عن القماش.',
    price: 2450, category_slug: 'hoodies', featured: false, sizes: SIZES_HOODIE,
    // Fully sold out on purpose — exercises the Sold Out + Notify Me path.
    colours: [{ name_en: 'Bone', name_ar: 'عظمي', hex: '#E4DED2', image_url: '/products/hoodie-bone.webp',
      stock: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 } }],
  },
  {
    slug: 'nocturne-tee', name_en: 'Nocturne Tee', name_ar: 'تي شيرت نوكتيرن',
    desc_en: '240gsm combed cotton, relaxed and boxy with drop shoulders. Thick ribbed collar that will not curl. Same tonal chest mark as the hoodie.',
    desc_ar: 'قطن ممشّط بوزن ٢٤٠ جرام، قَصّة واسعة بأكتاف منسدلة. ياقة مضلعة سميكة لا تتجعّد. نفس تطريز الصدر الموجود في الهودي.',
    price: 1290, category_slug: 'tees', featured: true, sizes: SIZES_TEE,
    colours: [
      { name_en: 'Charcoal', name_ar: 'فحمي', hex: '#232326', image_url: '/products/tee-black.webp',
        stock: { S: 8, M: 14, L: 16, XL: 9 } },
      { name_en: 'Bone', name_ar: 'عظمي', hex: '#E4DED2', image_url: '/products/tee-bone.webp',
        stock: { S: 5, M: 11, L: 7, XL: 2 } },
      { name_en: 'Slate', name_ar: 'رمادي أزرق', hex: '#5C6B78', image_url: '/products/tee-slate.webp',
        stock: { S: 3, M: 6, L: 9, XL: 0 } },
    ],
  },
  {
    slug: 'ash-tee', name_en: 'Ash Tee', name_ar: 'تي شيرت آش',
    desc_en: 'Slate blue-grey, pigment dyed so it fades toward the shoulders over a couple of summers rather than staying flat.',
    desc_ar: 'رمادي مائل للأزرق، مصبوغ بالبيجمنت ليبهت تدريجيًا عند الأكتاف عبر صيفين بدلًا من أن يبقى ثابتًا.',
    price: 1290, category_slug: 'tees', featured: false, sizes: SIZES_TEE,
    colours: [{ name_en: 'Slate', name_ar: 'رمادي أزرق', hex: '#5C6B78', image_url: '/products/tee-slate.webp',
      stock: { S: 2, M: 5, L: 4, XL: 1 } }],
  },
  {
    slug: 'ember-tee', name_en: 'Ember Tee', name_ar: 'تي شيرت إمبر',
    desc_en: 'Washed terracotta — the only warm colourway in Drop 001, made in the smallest run of the release.',
    desc_ar: 'لون تراكوتا مغسول — اللون الدافئ الوحيد في الإصدار ٠٠١، وبأقل كمية في الإصدار كله.',
    price: 1390, category_slug: 'tees', featured: true, sizes: SIZES_TEE,
    colours: [{ name_en: 'Ember', name_ar: 'جمري', hex: '#B0563A', image_url: '/products/tee-rust.webp',
      stock: { S: 2, M: 3, L: 2, XL: 0 } }],
  },
  {
    slug: 'blank-tee', name_en: 'Blank Tee', name_ar: 'تي شيرت بلانك',
    desc_en: 'Undyed bone cotton with no chest mark at all. The quietest piece we make, and the one we wear most.',
    desc_ar: 'قطن عظمي غير مصبوغ بلا أي تطريز على الصدر. أهدأ قطعة نصنعها، وأكثر واحدة نرتديها.',
    price: 1190, category_slug: 'tees', featured: false, sizes: SIZES_TEE,
    colours: [{ name_en: 'Bone', name_ar: 'عظمي', hex: '#E4DED2', image_url: '/products/tee-bone.webp',
      stock: { S: 6, M: 10, L: 12, XL: 5 } }],
  },
];

const coupons = [
  { code: 'AURA10', type: 'percent', value: 10, used_count: 0, active: true },
  { code: 'DROP001', type: 'fixed', value: 250, used_count: 0, usage_limit: 100, active: true },
  { code: 'EXPIRED', type: 'percent', value: 50, used_count: 0, active: true, expires_at: '2024-01-01' },
];

const socials = [
  { label: 'Instagram', url: 'https://instagram.com/aura', icon: 'instagram', sort_order: 0 },
  { label: 'WhatsApp', url: 'https://wa.me/201000000000', icon: 'whatsapp', sort_order: 1 },
  { label: 'TikTok', url: 'https://tiktok.com/@aura', icon: 'tiktok', sort_order: 2 },
  { label: 'Facebook', url: 'https://facebook.com/aura', icon: 'facebook', sort_order: 3 },
];

async function must(promise, label) {
  const { data, error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

if (reset) {
  console.log('--reset: clearing products, coupons and social_links (cascades to colours/sizes/variants/images)...');
  await must(supabase.from('products').delete().neq('id', '00000000-0000-0000-0000-000000000000'), 'clear products');
  await must(supabase.from('coupons').delete().neq('id', '00000000-0000-0000-0000-000000000000'), 'clear coupons');
  await must(supabase.from('social_links').delete().neq('id', '00000000-0000-0000-0000-000000000000'), 'clear socials');
}

console.log('Categories...');
await must(supabase.from('categories').upsert(categories, { onConflict: 'slug' }), 'categories');

console.log(`Products (${products.length})...`);
let inserted = 0, skipped = 0;
for (const p of products) {
  const existing = await must(
    supabase.from('products').select('id').eq('slug', p.slug).maybeSingle(),
    `check ${p.slug}`
  );
  if (existing) { skipped++; continue; }

  const product = await must(
    supabase.from('products').insert({
      slug: p.slug, name_en: p.name_en, name_ar: p.name_ar,
      desc_en: p.desc_en, desc_ar: p.desc_ar, price: p.price,
      category_slug: p.category_slug, featured: p.featured,
    }).select().single(),
    `insert product ${p.slug}`
  );

  const sizeRows = await must(
    supabase.from('product_sizes')
      .insert(p.sizes.map((label, i) => ({ product_id: product.id, label, sort_order: i })))
      .select(),
    `sizes for ${p.slug}`
  );
  const sizeIdByLabel = Object.fromEntries(sizeRows.map((s) => [s.label, s.id]));

  for (let ci = 0; ci < p.colours.length; ci++) {
    const c = p.colours[ci];
    const colour = await must(
      supabase.from('product_colours').insert({
        product_id: product.id, name_en: c.name_en, name_ar: c.name_ar,
        hex: c.hex, image_url: c.image_url, sort_order: ci,
      }).select().single(),
      `colour ${c.name_en} for ${p.slug}`
    );

    const variantRows = p.sizes
      .filter((label) => label in c.stock)
      .map((label) => ({
        product_id: product.id,
        colour_id: colour.id,
        size_id: sizeIdByLabel[label],
        stock_quantity: c.stock[label],
      }));
    await must(supabase.from('product_variants').insert(variantRows), `variants for ${p.slug}/${c.name_en}`);
  }
  inserted++;
}
console.log(`  inserted ${inserted}, skipped ${skipped} (already present)`);

console.log('Coupons...');
await must(supabase.from('coupons').upsert(coupons, { onConflict: 'code' }), 'coupons');

console.log('Social links...');
const existingSocials = await must(supabase.from('social_links').select('id'), 'check socials');
if (existingSocials.length === 0) {
  await must(supabase.from('social_links').insert(socials), 'social links');
} else {
  console.log('  skipped — social_links already has rows');
}

console.log('\nDone.');
