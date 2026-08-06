'use client';

import { useEffect, useMemo, useState } from 'react';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import { formatPrice, totalStock } from '@/lib/shop';
import type { Coupon, OrderStatus, Product, SocialLink } from '@/lib/types';
import { categories } from '@/lib/seed';
import PageHeading from '@/components/PageHeading';
import ImageUpload from '@/components/admin/ImageUpload';
import AboutEditor from '@/components/admin/AboutEditor';
import { Cross } from '@/components/Icons';

const PASSCODE = process.env.NEXT_PUBLIC_ADMIN_PASSCODE || 'aura';
const STATUSES: OrderStatus[] = ['pending', 'paid', 'shipped', 'completed', 'cancelled'];
const STOCK_IMAGES = [
  '/images/aura-hoodie-real.webp',
  '/images/aura-tshirt-real.webp',
  '/products/hoodie-black.webp',
  '/products/hoodie-bone.webp',
  '/products/hoodie-olive.webp',
  '/products/hoodie-choc.webp',
  '/products/tee-black.webp',
  '/products/tee-bone.webp',
  '/products/tee-slate.webp',
  '/products/tee-rust.webp',
];

const uid = () => Math.random().toString(36).slice(2, 9);

type Tab = 'overview' | 'products' | 'coupons' | 'orders' | 'socials' | 'about';

export default function AdminClient({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const s = useShop();
  const [tab, setTab] = useState<Tab>('overview');
  const [pass, setPass] = useState('');
  const [wrong, setWrong] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const stats = useMemo(() => {
    const paid = s.orders.filter((o) => o.status !== 'cancelled');
    const revenue = paid.reduce((a, o) => a + o.total, 0);
    const units = paid.reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty, 0), 0);
    return {
      revenue,
      orders: paid.length,
      units,
      avg: paid.length ? Math.round(revenue / paid.length) : 0,
    };
  }, [s.orders]);

  if (!mounted) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.admin.title} />
      </div>
    );
  }

  if (!s.adminUnlocked) {
    return (
      <div className="container-aura pb-32 pt-36 md:pt-44">
        <div className="mx-auto max-w-sm">
          <h1 className="display text-[10vw] text-bone sm:text-[6vw] md:text-[2.8rem]">
            {t.admin.signIn}
          </h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const ok = pass === PASSCODE;
              s.unlockAdmin(ok);
              setWrong(!ok);
            }}
            className="mt-9"
          >
            <label htmlFor="pass" className="eyebrow !text-bone-faint">
              {t.admin.passcode}
            </label>
            <input
              id="pass"
              type="password"
              value={pass}
              onChange={(e) => {
                setPass(e.target.value);
                setWrong(false);
              }}
              className={`field mt-2 ${wrong ? '!border-brass' : ''}`}
            />
            {wrong && <p className="mt-2 text-[12px] text-brass">{t.admin.wrong}</p>}
            <button type="submit" className="btn-brass mt-7 w-full">
              {t.admin.enter}
            </button>
          </form>
          <p className="mt-6 text-[12px] leading-relaxed text-bone-faint">
            Demo passcode: <span className="text-brass">aura</span> — set
            NEXT_PUBLIC_ADMIN_PASSCODE and move this behind real server-side auth before launch.
          </p>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: t.admin.overview },
    { id: 'products', label: t.admin.products },
    { id: 'coupons', label: t.admin.coupons },
    { id: 'orders', label: t.admin.orders },
    { id: 'about', label: t.nav.about },
    { id: 'socials', label: t.admin.socials },
  ];

  return (
    <div className="container-aura pb-32">
      <div className="flex flex-wrap items-end justify-between gap-6 pb-10 pt-36 md:pt-44">
        <h1 className="display text-[12vw] text-bone sm:text-[8vw] md:text-[4rem]">
          {t.admin.title}
        </h1>
        <div className="flex items-center gap-6">
          <button
            onClick={() => {
              if (confirm(t.admin.resetConfirm)) s.resetDemo();
            }}
            className="text-[11px] uppercase tracking-wide2 text-bone-faint hover:text-brass"
          >
            {t.admin.reset}
          </button>
          <button
            onClick={() => s.unlockAdmin(false)}
            className="text-[11px] uppercase tracking-wide2 text-bone-dim hover:text-brass"
          >
            {t.auth.logout}
          </button>
        </div>
      </div>

      <nav className="mb-12 flex flex-wrap gap-1 border-y border-bone/[0.08] py-3">
        {tabs.map((x) => (
          <button
            key={x.id}
            onClick={() => setTab(x.id)}
            className={`px-4 py-2 text-[11px] uppercase tracking-wide2 transition-colors ${
              tab === x.id ? 'text-brass' : 'text-bone-faint hover:text-bone'
            }`}
          >
            {x.label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {[
            { k: t.admin.revenue, v: formatPrice(stats.revenue, locale) },
            { k: t.admin.orderCount, v: String(stats.orders) },
            { k: t.admin.unitsSold, v: String(stats.units) },
            { k: t.admin.avgOrder, v: formatPrice(stats.avg, locale) },
          ].map((c) => (
            <div key={c.k} className="border border-bone/[0.1] p-6">
              <p className="text-[10px] uppercase tracking-wide2 text-bone-faint">{c.k}</p>
              <p className="mt-3 font-display text-[24px] text-brass md:text-[30px]">{c.v}</p>
            </div>
          ))}
          {s.notifies.length > 0 && (
            <div className="col-span-2 border border-bone/[0.1] p-6 lg:col-span-4">
              <p className="text-[10px] uppercase tracking-wide2 text-bone-faint">
                Notify / newsletter list ({s.notifies.length})
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {s.notifies.slice(0, 24).map((n) => (
                  <li key={n.id} className="border border-bone/[0.12] px-3 py-1.5 text-[12px] text-bone-dim">
                    {n.contact}
                    <span className="ms-2 text-bone-faint">{n.source}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === 'products' && (
        <ProductsTab
          locale={locale}
          editing={editing}
          setEditing={setEditing}
          products={s.products}
          onSave={s.upsertProduct}
          onDelete={s.deleteProduct}
        />
      )}

      {tab === 'coupons' && (
        <CouponsTab locale={locale} coupons={s.coupons} onSave={s.upsertCoupon} onDelete={s.deleteCoupon} />
      )}

      {tab === 'orders' && (
        <div>
          {s.orders.length === 0 ? (
            <p className="border border-bone/[0.08] px-8 py-16 text-[15px] text-bone-faint">
              {t.admin.noOrders}
            </p>
          ) : (
            <ul className="border-t border-bone/[0.1]">
              {s.orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-5 border-b border-bone/[0.1] py-5">
                  <div>
                    <p className="text-[14px] text-bone">{o.id}</p>
                    <p className="mt-1 text-[12px] text-bone-faint">
                      {o.address.fullName} · {o.address.governorate} ·{' '}
                      {o.payment === 'visa' ? t.checkout.visa : t.checkout.vodafone}
                    </p>
                  </div>
                  <div className="flex items-center gap-5">
                    <span className="text-[15px] text-brass">{formatPrice(o.total, locale)}</span>
                    <select
                      value={o.status}
                      onChange={(e) => s.setOrderStatus(o.id, e.target.value as OrderStatus)}
                      className="border border-bone/20 bg-transparent px-3 py-2 text-[12px] text-bone [&>option]:bg-ink-700"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {t.status[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'about' && <AboutEditor locale={locale} />}

      {tab === 'socials' && (
        <SocialsTab locale={locale} socials={s.socials} onSave={s.upsertSocial} onDelete={s.deleteSocial} />
      )}
    </div>
  );
}

/* ---------------- products ---------------- */

function blankProduct(): Product {
  return {
    id: `p-${uid()}`,
    slug: `new-piece-${uid()}`,
    nameEn: 'New piece',
    nameAr: 'قطعة جديدة',
    descEn: '',
    descAr: '',
    price: 1500,
    category: 'hoodies',
    colours: [
      {
        id: 'black',
        nameEn: 'Charcoal',
        nameAr: 'فحمي',
        hex: '#232326',
        image: '/products/hoodie-black.webp',
      },
    ],
    sizes: [
      { id: 'm', label: 'M' },
      { id: 'l', label: 'L' },
    ],
    stock: { 'black:m': 5, 'black:l': 5 },
  };
}

function ProductsTab({
  locale,
  products,
  editing,
  setEditing,
  onSave,
  onDelete,
}: {
  locale: Locale;
  products: Product[];
  editing: Product | null;
  setEditing: (p: Product | null) => void;
  onSave: (p: Product) => void;
  onDelete: (id: string) => void;
}) {
  const t = getDict(locale);

  if (editing) {
    return <ProductEditor locale={locale} product={editing} onCancel={() => setEditing(null)} onSave={(p) => { onSave(p); setEditing(null); }} />;
  }

  return (
    <div>
      <button onClick={() => setEditing(blankProduct())} className="btn-brass mb-8">
        {t.admin.newProduct}
      </button>

      <ul className="grid gap-4">
        {products.map((p) => (
          <li key={p.id} className="flex items-center gap-5 border border-bone/[0.1] p-4">
            <span className="card-paper h-16 w-14 shrink-0">
              <img src={p.colours[0]?.image} alt="" className="h-full w-full object-contain p-1" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] text-bone">{p.nameEn}</p>
              <p className="truncate text-[12px] text-bone-faint">
                {p.nameAr} · {p.colours.length} {t.admin.colours.toLowerCase()} · {p.sizes.length}{' '}
                {t.admin.sizes.toLowerCase()} · stock {totalStock(p)}
              </p>
            </div>
            <span className="shrink-0 text-[14px] text-brass">{formatPrice(p.price, locale)}</span>
            <button
              onClick={() => setEditing(p)}
              className="shrink-0 text-[11px] uppercase tracking-wide2 text-bone-dim hover:text-brass"
            >
              {t.admin.edit}
            </button>
            <button
              onClick={() => confirm(t.admin.confirmDelete) && onDelete(p.id)}
              className="shrink-0 text-bone-faint hover:text-brass"
              aria-label={t.admin.delete}
            >
              <Cross className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProductEditor({
  locale,
  product,
  onSave,
  onCancel,
}: {
  locale: Locale;
  product: Product;
  onSave: (p: Product) => void;
  onCancel: () => void;
}) {
  const t = getDict(locale);
  const [p, setP] = useState<Product>(structuredClone(product));

  // Dropdown options = built-in art + anything already on this product (including
  // previously uploaded files) + anything uploaded during this edit session.
  const [options, setOptions] = useState<string[]>(() =>
    Array.from(new Set([...STOCK_IMAGES, ...product.colours.map((c) => c.image)]))
  );

  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((s) => ({ ...s, [k]: v }));

  function setColourImage(index: number, url: string) {
    setOptions((o) => (o.includes(url) ? o : [...o, url]));
    setP((s) => {
      const n = [...s.colours];
      n[index] = { ...n[index], image: url };
      return { ...s, colours: n };
    });
  }

  function addColour() {
    set('colours', [
      ...p.colours,
      { id: uid(), nameEn: 'New colour', nameAr: 'لون جديد', hex: '#888888', image: STOCK_IMAGES[0] },
    ]);
  }
  function addSize() {
    set('sizes', [...p.sizes, { id: uid(), label: 'XS' }]);
  }

  const stockAt = (c: string, sz: string) => p.stock[`${c}:${sz}`] ?? 0;
  const setStock = (c: string, sz: string, n: number) =>
    setP((s) => ({ ...s, stock: { ...s.stock, [`${c}:${sz}`]: Math.max(0, n) } }));

  return (
    <div className="max-w-4xl">
      <div className="grid gap-7 sm:grid-cols-2">
        {[
          { k: 'nameEn' as const, label: t.admin.nameEn },
          { k: 'nameAr' as const, label: t.admin.nameAr },
        ].map((f) => (
          <div key={f.k}>
            <label className="eyebrow !text-bone-faint">{f.label}</label>
            <input value={p[f.k]} onChange={(e) => set(f.k, e.target.value)} className="field mt-2" />
          </div>
        ))}

        <div>
          <label className="eyebrow !text-bone-faint">{t.admin.price}</label>
          <input
            type="number"
            value={p.price}
            onChange={(e) => set('price', Number(e.target.value) || 0)}
            className="field mt-2"
          />
        </div>

        <div>
          <label className="eyebrow !text-bone-faint">{t.admin.category}</label>
          <select
            value={p.category}
            onChange={(e) => set('category', e.target.value)}
            className="field mt-2 [&>option]:bg-ink-700"
          >
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {locale === 'ar' ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="eyebrow !text-bone-faint">{t.admin.descEn}</label>
          <textarea
            value={p.descEn}
            onChange={(e) => set('descEn', e.target.value)}
            rows={3}
            className="field mt-2 resize-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="eyebrow !text-bone-faint">{t.admin.descAr}</label>
          <textarea
            value={p.descAr}
            onChange={(e) => set('descAr', e.target.value)}
            rows={3}
            className="field mt-2 resize-none"
            dir="rtl"
          />
        </div>
      </div>

      {/* colours — unlimited */}
      <div className="mt-12">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="eyebrow">{t.admin.colours}</h3>
          <button onClick={addColour} className="text-[11px] uppercase tracking-wide2 text-brass">
            + {t.admin.addColour}
          </button>
        </div>
        <ul className="space-y-3">
          {p.colours.map((c, i) => (
            <li
              key={c.id}
              className="grid items-center gap-3 border border-bone/[0.1] p-3 sm:grid-cols-[1fr_1fr_auto_1fr_auto_auto]"
            >
              <input
                value={c.nameEn}
                onChange={(e) => {
                  const n = [...p.colours];
                  n[i] = { ...c, nameEn: e.target.value };
                  set('colours', n);
                }}
                className="field !py-2 !text-[13px]"
              />
              <input
                value={c.nameAr}
                dir="rtl"
                onChange={(e) => {
                  const n = [...p.colours];
                  n[i] = { ...c, nameAr: e.target.value };
                  set('colours', n);
                }}
                className="field !py-2 !text-[13px]"
              />
              <input
                type="color"
                value={c.hex}
                onChange={(e) => {
                  const n = [...p.colours];
                  n[i] = { ...c, hex: e.target.value };
                  set('colours', n);
                }}
                className="h-8 w-10 cursor-pointer border border-bone/20 bg-transparent"
              />
              <select
                value={c.image}
                onChange={(e) => setColourImage(i, e.target.value)}
                aria-label={t.admin.image}
                className="field !py-2 !text-[12px] [&>option]:bg-ink-700"
              >
                {options.map((img) => (
                  <option key={img} value={img}>
                    {img.split('/').pop()}
                  </option>
                ))}
              </select>
              <ImageUpload value={c.image} onUploaded={(url) => setColourImage(i, url)} />
              <button
                onClick={() => set('colours', p.colours.filter((x) => x.id !== c.id))}
                className="text-bone-faint hover:text-brass"
                aria-label={t.admin.delete}
              >
                <Cross className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* sizes — unlimited */}
      <div className="mt-10">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="eyebrow">{t.admin.sizes}</h3>
          <button onClick={addSize} className="text-[11px] uppercase tracking-wide2 text-brass">
            + {t.admin.addSize}
          </button>
        </div>
        <ul className="flex flex-wrap gap-3">
          {p.sizes.map((sz, i) => (
            <li key={sz.id} className="flex items-center gap-2 border border-bone/[0.1] p-2">
              <input
                value={sz.label}
                onChange={(e) => {
                  const n = [...p.sizes];
                  n[i] = { ...sz, label: e.target.value };
                  set('sizes', n);
                }}
                className="w-16 border-0 bg-transparent text-center text-[13px] text-bone focus:outline-none"
              />
              <button
                onClick={() => set('sizes', p.sizes.filter((x) => x.id !== sz.id))}
                className="text-bone-faint hover:text-brass"
                aria-label={t.admin.delete}
              >
                <Cross className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* stock matrix */}
      <div className="mt-10">
        <h3 className="eyebrow mb-5">{t.admin.stockMatrix}</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className="border-b border-bone/[0.1] p-2 text-start text-[10px] uppercase tracking-wide2 text-bone-faint" />
                {p.sizes.map((sz) => (
                  <th
                    key={sz.id}
                    className="border-b border-bone/[0.1] p-2 text-[10px] uppercase tracking-wide2 text-bone-faint"
                  >
                    {sz.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {p.colours.map((c) => (
                <tr key={c.id}>
                  <td className="border-b border-bone/[0.06] p-2 text-bone-dim">{c.nameEn}</td>
                  {p.sizes.map((sz) => (
                    <td key={sz.id} className="border-b border-bone/[0.06] p-1 text-center">
                      <input
                        type="number"
                        min={0}
                        value={stockAt(c.id, sz.id)}
                        onChange={(e) => setStock(c.id, sz.id, Number(e.target.value))}
                        className="w-14 border border-bone/15 bg-transparent py-1.5 text-center text-bone focus:border-brass focus:outline-none"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-10 flex gap-3">
        <button onClick={() => onSave(p)} className="btn-brass">
          {t.admin.save}
        </button>
        <button onClick={onCancel} className="btn-ghost">
          {t.admin.cancel}
        </button>
      </div>
    </div>
  );
}

/* ---------------- coupons ---------------- */

function CouponsTab({
  locale,
  coupons,
  onSave,
  onDelete,
}: {
  locale: Locale;
  coupons: Coupon[];
  onSave: (c: Coupon) => void;
  onDelete: (id: string) => void;
}) {
  const t = getDict(locale);

  return (
    <div>
      <button
        onClick={() =>
          onSave({ id: uid(), code: 'NEWCODE', type: 'percent', value: 10, usedCount: 0, active: true })
        }
        className="btn-brass mb-8"
      >
        {t.admin.newCoupon}
      </button>

      <ul className="space-y-3">
        {coupons.map((c) => (
          <li
            key={c.id}
            className="grid items-center gap-3 border border-bone/[0.1] p-3 sm:grid-cols-[1.2fr_1fr_0.8fr_1fr_0.8fr_auto]"
          >
            <input
              value={c.code}
              onChange={(e) => onSave({ ...c, code: e.target.value.toUpperCase() })}
              className="field !py-2 !text-[13px] uppercase"
            />
            <select
              value={c.type}
              onChange={(e) => onSave({ ...c, type: e.target.value as Coupon['type'] })}
              className="field !py-2 !text-[13px] [&>option]:bg-ink-700"
            >
              <option value="percent">{t.admin.percent}</option>
              <option value="fixed">{t.admin.fixed}</option>
            </select>
            <input
              type="number"
              value={c.value}
              onChange={(e) => onSave({ ...c, value: Number(e.target.value) || 0 })}
              className="field !py-2 !text-[13px]"
            />
            <input
              type="date"
              value={c.expiresAt?.slice(0, 10) ?? ''}
              onChange={(e) => onSave({ ...c, expiresAt: e.target.value || undefined })}
              className="field !py-2 !text-[13px] [color-scheme:dark]"
            />
            <input
              type="number"
              placeholder={t.admin.usageLimit}
              value={c.usageLimit ?? ''}
              onChange={(e) =>
                onSave({ ...c, usageLimit: e.target.value ? Number(e.target.value) : undefined })
              }
              className="field !py-2 !text-[13px]"
            />
            <div className="flex items-center gap-3">
              <span className="whitespace-nowrap text-[11px] text-bone-faint">
                {t.admin.used} {c.usedCount}
              </span>
              <button
                onClick={() => confirm(t.admin.confirmDelete) && onDelete(c.id)}
                className="text-bone-faint hover:text-brass"
                aria-label={t.admin.delete}
              >
                <Cross className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- socials ---------------- */

const ICON_KEYS = ['instagram', 'whatsapp', 'tiktok', 'facebook', 'x', 'youtube', 'telegram', 'link'];

function SocialsTab({
  locale,
  socials,
  onSave,
  onDelete,
}: {
  locale: Locale;
  socials: SocialLink[];
  onSave: (s: SocialLink) => void;
  onDelete: (id: string) => void;
}) {
  const t = getDict(locale);

  return (
    <div>
      <button
        onClick={() => onSave({ id: uid(), label: 'New link', url: 'https://', icon: 'link' })}
        className="btn-brass mb-8"
      >
        {t.admin.newSocial}
      </button>

      <ul className="space-y-3">
        {socials.map((s) => (
          <li
            key={s.id}
            className="grid items-center gap-3 border border-bone/[0.1] p-3 sm:grid-cols-[1fr_2fr_1fr_auto]"
          >
            <input
              value={s.label}
              onChange={(e) => onSave({ ...s, label: e.target.value })}
              className="field !py-2 !text-[13px]"
            />
            <input
              value={s.url}
              onChange={(e) => onSave({ ...s, url: e.target.value })}
              className="field !py-2 !text-[13px]"
            />
            <select
              value={s.icon}
              onChange={(e) => onSave({ ...s, icon: e.target.value })}
              className="field !py-2 !text-[13px] [&>option]:bg-ink-700"
            >
              {ICON_KEYS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <button
              onClick={() => confirm(t.admin.confirmDelete) && onDelete(s.id)}
              className="text-bone-faint hover:text-brass"
              aria-label={t.admin.delete}
            >
              <Cross className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
