import type { AboutContent, Category, Coupon, Product, SocialLink } from './types';
import { getDict } from './i18n';

export const SHIPPING_FLAT = 60;
export const FREE_SHIPPING_OVER = 3000;

export const categories: Category[] = [
  { slug: 'hoodies', nameEn: 'Hoodies', nameAr: 'هوديز' },
  { slug: 'tees', nameEn: 'T-Shirts', nameAr: 'تي شيرت' },
];

const SIZES_HOODIE = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
  { id: 'l', label: 'L' },
  { id: 'xl', label: 'XL' },
  { id: 'xxl', label: 'XXL' },
];

const SIZES_TEE = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
  { id: 'l', label: 'L' },
  { id: 'xl', label: 'XL' },
];

/** Build a stock map from a compact spec. Missing entries are 0 (sold out). */
function stock(spec: Record<string, Record<string, number>>) {
  const out: Record<string, number> = {};
  for (const colour of Object.keys(spec)) {
    for (const size of Object.keys(spec[colour])) {
      out[`${colour}:${size}`] = spec[colour][size];
    }
  }
  return out;
}

// NOT wired into the running app any more — products/coupons/socials moved to Postgres
// (see README "Database (Supabase)"). scripts/seed-supabase.mjs is a separate, faithful
// port of this same data for seeding the real database; editing the arrays below no
// longer changes what the storefront shows. Kept as the original design reference.
export const seedProducts: Product[] = [
  // --- The flame-logo pieces: real product photography, shown in the hero ---
  {
    id: 'p-flame-hoodie',
    slug: 'flame-hoodie',
    nameEn: 'Flame Hoodie',
    nameAr: 'هودي الشعلة',
    descEn:
      'Acid-washed heavyweight fleece with the AURA flame logo screened across the chest. Oversized fit, double-layer hood, kangaroo pocket and ribbed cuffs. Every piece washes down slightly differently, so no two are identical.',
    descAr:
      'صوف ثقيل بغسلة أسيد مع شعار AURA باللهب مطبوع على الصدر. قَصّة واسعة، كابيوشن بطبقتين، جيب أمامي وأساور مضلعة. كل قطعة تُغسل بشكل مختلف قليلًا، فلا توجد قطعتان متطابقتان.',
    price: 2890,
    category: 'hoodies',
    featured: true,
    colours: [
      {
        id: 'washed-black',
        nameEn: 'Washed Black',
        nameAr: 'أسود مغسول',
        hex: '#3A3A3C',
        image: '/images/aura-hoodie-real.webp',
      },
    ],
    sizes: SIZES_HOODIE,
    stock: stock({ 'washed-black': { s: 5, m: 11, l: 14, xl: 8, xxl: 3 } }),
  },
  {
    id: 'p-flame-tee',
    slug: 'flame-tee',
    nameEn: 'Flame Tee',
    nameAr: 'تي شيرت الشعلة',
    descEn:
      'The flame logo on an acid-washed heavyweight tee. Boxy, drop-shouldered, with a thick ribbed collar that holds its shape. Cut from the same washed cotton as the hoodie.',
    descAr:
      'شعار اللهب على تي شيرت ثقيل بغسلة أسيد. قَصّة واسعة بأكتاف منسدلة، وياقة مضلعة سميكة تحافظ على شكلها. من نفس القطن المغسول المستخدم في الهودي.',
    price: 1490,
    category: 'tees',
    featured: true,
    colours: [
      {
        id: 'washed-black',
        nameEn: 'Washed Black',
        nameAr: 'أسود مغسول',
        hex: '#3A3A3C',
        image: '/images/aura-tshirt-real.webp',
      },
    ],
    sizes: SIZES_TEE,
    stock: stock({ 'washed-black': { s: 6, m: 13, l: 15, xl: 7 } }),
  },
  {
    id: 'p-nocturne-hoodie',
    slug: 'nocturne-hoodie',
    nameEn: 'Nocturne Hoodie',
    nameAr: 'هودي نوكتيرن',
    descEn:
      '420gsm brushed loopback cotton in deep charcoal. Relaxed boxy fit with dropped shoulders, ribbed cuffs and hem, and solid brass aglets on flat drawcords. Tonal embroidered mark at the left chest.',
    descAr:
      'قطن لوب باك مفرَّش بوزن ٤٢٠ جرام بلون فحمي غامق. قَصّة واسعة بأكتاف منسدلة، أساور وحاشية مضلعة، وأطراف أربطة من النحاس الخالص. تطريز بنفس اللون على الصدر الأيسر.',
    price: 2450,
    category: 'hoodies',
    featured: true,
    colours: [
      { id: 'black', nameEn: 'Charcoal', nameAr: 'فحمي', hex: '#232326', image: '/products/hoodie-black.webp' },
      { id: 'bone', nameEn: 'Bone', nameAr: 'عظمي', hex: '#E4DED2', image: '/products/hoodie-bone.webp' },
    ],
    sizes: SIZES_HOODIE,
    stock: stock({
      black: { s: 4, m: 9, l: 12, xl: 6, xxl: 2 },
      bone: { s: 3, m: 7, l: 5, xl: 0, xxl: 0 },
    }),
  },
  {
    id: 'p-dust-hoodie',
    slug: 'dust-hoodie',
    nameEn: 'Dust Hoodie',
    nameAr: 'هودي داست',
    descEn:
      'The Nocturne body in washed olive. Garment-dyed after construction so the seams pull a shade deeper than the panels — every piece ages slightly differently.',
    descAr:
      'نفس جسم نوكتيرن بلون زيتوني مغسول. مصبوغ بعد التجميع فتظهر الحياكة أغمق قليلًا من القماش — كل قطعة تتعتّق بشكل مختلف.',
    price: 2450,
    category: 'hoodies',
    featured: true,
    colours: [
      { id: 'olive', nameEn: 'Washed Olive', nameAr: 'زيتوني مغسول', hex: '#7A7C55', image: '/products/hoodie-olive.webp' },
    ],
    sizes: SIZES_HOODIE,
    stock: stock({ olive: { s: 2, m: 6, l: 8, xl: 4, xxl: 1 } }),
  },
  {
    id: 'p-vault-zip',
    slug: 'vault-zip-hoodie',
    nameEn: 'Vault Zip Hoodie',
    nameAr: 'هودي فولت بسحّاب',
    descEn:
      'Full-zip in dark chocolate with an unplated brass puller that patinas with wear. Double-layer hood, heavier ribbing at the cuff to hold shape.',
    descAr:
      'هودي بسحّاب كامل بلون بني داكن مع سحّاب نحاسي غير مطلي يتعتّق مع الاستخدام. كابيوشن بطبقتين، وأساور مضلعة أثقل للحفاظ على الشكل.',
    price: 2790,
    category: 'hoodies',
    featured: true,
    colours: [
      { id: 'choc', nameEn: 'Chocolate', nameAr: 'شوكولاتة', hex: '#4A342A', image: '/products/hoodie-choc.webp' },
    ],
    sizes: SIZES_HOODIE,
    stock: stock({ choc: { s: 1, m: 4, l: 6, xl: 3, xxl: 0 } }),
  },
  {
    id: 'p-halo-hoodie',
    slug: 'halo-hoodie',
    nameEn: 'Halo Hoodie',
    nameAr: 'هودي هالو',
    descEn:
      'Bone colourway of the Nocturne body, undyed at the cord so the drawstrings sit a half-tone warmer than the fleece.',
    descAr:
      'نسخة عظمية من جسم نوكتيرن، بأربطة غير مصبوغة تميل للدفء بدرجة نصفية عن القماش.',
    price: 2450,
    category: 'hoodies',
    colours: [
      { id: 'bone', nameEn: 'Bone', nameAr: 'عظمي', hex: '#E4DED2', image: '/products/hoodie-bone.webp' },
    ],
    sizes: SIZES_HOODIE,
    // Fully sold out — exercises the Sold Out + Notify Me path
    stock: stock({ bone: { s: 0, m: 0, l: 0, xl: 0, xxl: 0 } }),
  },
  {
    id: 'p-nocturne-tee',
    slug: 'nocturne-tee',
    nameEn: 'Nocturne Tee',
    nameAr: 'تي شيرت نوكتيرن',
    descEn:
      '240gsm combed cotton, relaxed and boxy with drop shoulders. Thick ribbed collar that will not curl. Same tonal chest mark as the hoodie.',
    descAr:
      'قطن ممشّط بوزن ٢٤٠ جرام، قَصّة واسعة بأكتاف منسدلة. ياقة مضلعة سميكة لا تتجعّد. نفس تطريز الصدر الموجود في الهودي.',
    price: 1290,
    category: 'tees',
    featured: true,
    colours: [
      { id: 'black', nameEn: 'Charcoal', nameAr: 'فحمي', hex: '#232326', image: '/products/tee-black.webp' },
      { id: 'bone', nameEn: 'Bone', nameAr: 'عظمي', hex: '#E4DED2', image: '/products/tee-bone.webp' },
      { id: 'slate', nameEn: 'Slate', nameAr: 'رمادي أزرق', hex: '#5C6B78', image: '/products/tee-slate.webp' },
    ],
    sizes: SIZES_TEE,
    stock: stock({
      black: { s: 8, m: 14, l: 16, xl: 9 },
      bone: { s: 5, m: 11, l: 7, xl: 2 },
      slate: { s: 3, m: 6, l: 9, xl: 0 },
    }),
  },
  {
    id: 'p-ash-tee',
    slug: 'ash-tee',
    nameEn: 'Ash Tee',
    nameAr: 'تي شيرت آش',
    descEn:
      'Slate blue-grey, pigment dyed so it fades toward the shoulders over a couple of summers rather than staying flat.',
    descAr:
      'رمادي مائل للأزرق، مصبوغ بالبيجمنت ليبهت تدريجيًا عند الأكتاف عبر صيفين بدلًا من أن يبقى ثابتًا.',
    price: 1290,
    category: 'tees',
    colours: [
      { id: 'slate', nameEn: 'Slate', nameAr: 'رمادي أزرق', hex: '#5C6B78', image: '/products/tee-slate.webp' },
    ],
    sizes: SIZES_TEE,
    stock: stock({ slate: { s: 2, m: 5, l: 4, xl: 1 } }),
  },
  {
    id: 'p-ember-tee',
    slug: 'ember-tee',
    nameEn: 'Ember Tee',
    nameAr: 'تي شيرت إمبر',
    descEn:
      'Washed terracotta — the only warm colourway in Drop 001, made in the smallest run of the release.',
    descAr:
      'لون تراكوتا مغسول — اللون الدافئ الوحيد في الإصدار ٠٠١، وبأقل كمية في الإصدار كله.',
    price: 1390,
    category: 'tees',
    featured: true,
    colours: [
      { id: 'rust', nameEn: 'Ember', nameAr: 'جمري', hex: '#B0563A', image: '/products/tee-rust.webp' },
    ],
    sizes: SIZES_TEE,
    stock: stock({ rust: { s: 2, m: 3, l: 2, xl: 0 } }),
  },
  {
    id: 'p-blank-tee',
    slug: 'blank-tee',
    nameEn: 'Blank Tee',
    nameAr: 'تي شيرت بلانك',
    descEn:
      'Undyed bone cotton with no chest mark at all. The quietest piece we make, and the one we wear most.',
    descAr:
      'قطن عظمي غير مصبوغ بلا أي تطريز على الصدر. أهدأ قطعة نصنعها، وأكثر واحدة نرتديها.',
    price: 1190,
    category: 'tees',
    colours: [
      { id: 'bone', nameEn: 'Bone', nameAr: 'عظمي', hex: '#E4DED2', image: '/products/tee-bone.webp' },
    ],
    sizes: SIZES_TEE,
    stock: stock({ bone: { s: 6, m: 10, l: 12, xl: 5 } }),
  },
];

export const seedCoupons: Coupon[] = [
  { id: 'c1', code: 'AURA10', type: 'percent', value: 10, usedCount: 0, active: true },
  { id: 'c2', code: 'DROP001', type: 'fixed', value: 250, usedCount: 0, usageLimit: 100, active: true },
  {
    id: 'c3',
    code: 'EXPIRED',
    type: 'percent',
    value: 50,
    usedCount: 0,
    active: true,
    expiresAt: '2024-01-01',
  },
];

/** Defaults come from the dictionaries, so the shipped copy and the editable copy
 *  can never drift apart at launch. */
export const seedAbout: AboutContent = (() => {
  const en = getDict('en').about;
  const ar = getDict('ar').about;
  return {
    titleEn: en.title,
    titleAr: ar.title,
    leadEn: en.lead,
    leadAr: ar.lead,
    sections: [
      { id: 's1', n: '01', titleEn: en.s1Title, titleAr: ar.s1Title, bodyEn: en.s1Body, bodyAr: ar.s1Body },
      { id: 's2', n: '02', titleEn: en.s2Title, titleAr: ar.s2Title, bodyEn: en.s2Body, bodyAr: ar.s2Body },
      { id: 's3', n: '03', titleEn: en.s3Title, titleAr: ar.s3Title, bodyEn: en.s3Body, bodyAr: ar.s3Body },
    ],
    closingEn: en.closing,
    closingAr: ar.closing,
  };
})();

export const seedSocials: SocialLink[] = [
  { id: 's1', label: 'Instagram', url: 'https://instagram.com/aura', icon: 'instagram' },
  { id: 's2', label: 'WhatsApp', url: 'https://wa.me/201000000000', icon: 'whatsapp' },
  { id: 's3', label: 'TikTok', url: 'https://tiktok.com/@aura', icon: 'tiktok' },
  { id: 's4', label: 'Facebook', url: 'https://facebook.com/aura', icon: 'facebook' },
];

export const GOVERNORATES = [
  { en: 'Cairo', ar: 'القاهرة' },
  { en: 'Giza', ar: 'الجيزة' },
  { en: 'Alexandria', ar: 'الإسكندرية' },
  { en: 'Qalyubia', ar: 'القليوبية' },
  { en: 'Port Said', ar: 'بورسعيد' },
  { en: 'Suez', ar: 'السويس' },
  { en: 'Dakahlia', ar: 'الدقهلية' },
  { en: 'Sharqia', ar: 'الشرقية' },
  { en: 'Gharbia', ar: 'الغربية' },
  { en: 'Monufia', ar: 'المنوفية' },
  { en: 'Beheira', ar: 'البحيرة' },
  { en: 'Kafr El Sheikh', ar: 'كفر الشيخ' },
  { en: 'Damietta', ar: 'دمياط' },
  { en: 'Ismailia', ar: 'الإسماعيلية' },
  { en: 'Faiyum', ar: 'الفيوم' },
  { en: 'Beni Suef', ar: 'بني سويف' },
  { en: 'Minya', ar: 'المنيا' },
  { en: 'Asyut', ar: 'أسيوط' },
  { en: 'Sohag', ar: 'سوهاج' },
  { en: 'Qena', ar: 'قنا' },
  { en: 'Luxor', ar: 'الأقصر' },
  { en: 'Aswan', ar: 'أسوان' },
  { en: 'Red Sea', ar: 'البحر الأحمر' },
  { en: 'New Valley', ar: 'الوادي الجديد' },
  { en: 'Matrouh', ar: 'مطروح' },
  { en: 'North Sinai', ar: 'شمال سيناء' },
  { en: 'South Sinai', ar: 'جنوب سيناء' },
];

export const WHATSAPP_NUMBER = '201000000000';
