'use client';

import { useEffect, useMemo, useState } from 'react';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import { formatPrice, totalStock } from '@/lib/shop';
import type { Coupon, Order, OrderStatus, Product, SocialLink } from '@/lib/types';
import { categories } from '@/lib/seed';
import PageHeading from '@/components/PageHeading';
import ImageUpload from '@/components/admin/ImageUpload';
import AboutEditor from '@/components/admin/AboutEditor';
import AccountSettings from '@/components/admin/AccountSettings';
import AdminAccounts from '@/components/admin/AdminAccounts';
import { Cross } from '@/components/Icons';

/** The orders list carries the real DB uuid alongside the display `Order` (whose `id`
 *  is the customer-facing order number) — PATCH /api/admin/orders needs the uuid. */
type AdminOrder = Order & { _dbId: string };

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || res.statusText);
  return res.json();
}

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

type Tab = 'overview' | 'products' | 'coupons' | 'orders' | 'socials' | 'about' | 'account';

export default function AdminClient({
  locale,
  adminEmail,
}: {
  locale: Locale;
  adminEmail: string;
}) {
  const t = getDict(locale);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const notifies = useShop((s) => s.notifies);
  const [tab, setTab] = useState<Tab>('overview');
  const [email, setEmail] = useState(adminEmail);
  const [editing, setEditing] = useState<Product | null>(null);

  // Products, coupons, orders and social links now live in Postgres — see
  // src/app/api/admin/{products,coupons,orders,socials}/route.ts. Each tab fetches its
  // own resource lazily on first visit rather than all four loading up front, since a
  // given admin session usually only touches one or two of these in a sitting.
  const [products, setProducts] = useState<Product[] | null>(null);
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [socials, setSocials] = useState<SocialLink[] | null>(null);
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);

  const loadProducts = () => getJSON<{ products: Product[] }>('/api/admin/products').then((d) => setProducts(d.products));
  const loadCoupons = () => getJSON<{ coupons: Coupon[] }>('/api/admin/coupons').then((d) => setCoupons(d.coupons));
  const loadSocials = () => getJSON<{ socials: SocialLink[] }>('/api/admin/socials').then((d) => setSocials(d.socials));
  const loadOrders = () => getJSON<{ orders: AdminOrder[] }>('/api/admin/orders').then((d) => setOrders(d.orders));

  useEffect(() => {
    if (tab === 'products' && products === null) loadProducts();
    if (tab === 'coupons' && coupons === null) loadCoupons();
    if (tab === 'socials' && socials === null) loadSocials();
    if ((tab === 'orders' || tab === 'overview') && orders === null) loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function saveProduct(p: Product) {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(p),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Could not save the product.');
      return;
    }
    await loadProducts();
  }
  async function deleteProduct(id: string) {
    await fetch('/api/admin/products', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    setProducts((p) => p?.filter((x) => x.id !== id) ?? null);
  }

  async function saveCoupon(c: Coupon) {
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(c),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Could not save the coupon.');
      return;
    }
    await loadCoupons();
  }
  async function deleteCoupon(id: string) {
    await fetch('/api/admin/coupons', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    setCoupons((c) => c?.filter((x) => x.id !== id) ?? null);
  }

  async function saveSocial(social: SocialLink) {
    const res = await fetch('/api/admin/socials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(social),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Could not save the link.');
      return;
    }
    await loadSocials();
  }
  async function deleteSocial(id: string) {
    await fetch('/api/admin/socials', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    setSocials((s) => s?.filter((x) => x.id !== id) ?? null);
  }

  async function setOrderStatus(dbId: string, status: OrderStatus) {
    setOrders((os) => os?.map((o) => (o._dbId === dbId ? { ...o, status } : o)) ?? null);
    const res = await fetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: dbId, status }),
    });
    // Cancelling restores stock server-side; refetch so the orders list (and any admin
    // looking at Products) reflects it rather than showing a status change with no
    // visible cause.
    if (status === 'cancelled' && res.ok) await loadOrders();
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    // Full navigation so the server re-evaluates the (now absent) session.
    window.location.assign(`/${locale}/admin/login`);
  }

  const stats = useMemo(() => {
    const paid = (orders ?? []).filter((o) => o.status !== 'cancelled');
    const revenue = paid.reduce((a, o) => a + o.total, 0);
    const units = paid.reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty, 0), 0);
    return {
      revenue,
      orders: paid.length,
      units,
      avg: paid.length ? Math.round(revenue / paid.length) : 0,
    };
  }, [orders]);

  if (!mounted) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.admin.title} />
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
    { id: 'account', label: t.admin.account },
  ];

  return (
    <div className="container-aura pb-32">
      <div className="flex flex-wrap items-end justify-between gap-6 pb-10 pt-36 md:pt-44">
        <h1 className="display text-[12vw] text-bone sm:text-[8vw] md:text-[4rem]">
          {t.admin.title}
        </h1>
        <div className="flex items-center gap-6">
          <span className="text-[11px] text-bone-faint" dir="ltr">
            {email}
          </span>
          <button
            onClick={logout}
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
          {notifies.length > 0 && (
            <div className="col-span-2 border border-bone/[0.1] p-6 lg:col-span-4">
              <p className="text-[10px] uppercase tracking-wide2 text-bone-faint">
                Notify / newsletter list ({notifies.length})
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {notifies.slice(0, 24).map((n) => (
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
        products === null ? (
          <p className="text-[13px] text-bone-faint">{t.admin.loading}</p>
        ) : (
          <ProductsTab
            locale={locale}
            editing={editing}
            setEditing={setEditing}
            products={products}
            onSave={saveProduct}
            onDelete={deleteProduct}
          />
        )
      )}

      {tab === 'coupons' && (
        coupons === null ? (
          <p className="text-[13px] text-bone-faint">{t.admin.loading}</p>
        ) : (
          <CouponsTab locale={locale} coupons={coupons} onSave={saveCoupon} onDelete={deleteCoupon} />
        )
      )}

      {tab === 'orders' && (
        <div>
          {orders === null ? (
            <p className="text-[13px] text-bone-faint">{t.admin.loading}</p>
          ) : orders.length === 0 ? (
            <p className="border border-bone/[0.08] px-8 py-16 text-[15px] text-bone-faint">
              {t.admin.noOrders}
            </p>
          ) : (
            <ul className="border-t border-bone/[0.1]">
              {orders.map((o) => (
                <li key={o._dbId} className="flex flex-wrap items-center justify-between gap-5 border-b border-bone/[0.1] py-5">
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
                      onChange={(e) => setOrderStatus(o._dbId, e.target.value as OrderStatus)}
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

      {tab === 'account' && (
        <>
          <AccountSettings locale={locale} email={email} onEmailChange={setEmail} />
          <AdminAccounts locale={locale} currentEmail={email} />
        </>
      )}

      {tab === 'socials' && (
        socials === null ? (
          <p className="text-[13px] text-bone-faint">{t.admin.loading}</p>
        ) : (
          <SocialsTab locale={locale} socials={socials} onSave={saveSocial} onDelete={deleteSocial} />
        )
      )}
    </div>
  );
}

/* ---------------- products ---------------- */

function blankProduct(): Product {
  return {
    // Empty id is the "this is a new product" sentinel for POST /api/admin/products —
    // it inserts rather than updates when id is falsy, and returns the real DB id.
    id: '',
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
