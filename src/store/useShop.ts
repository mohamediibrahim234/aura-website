'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  AboutContent,
  Coupon,
  NotifyRequest,
  Order,
  OrderStatus,
  Product,
  SocialLink,
  User,
} from '@/lib/types';
import { seedAbout, seedCoupons, seedProducts, seedSocials } from '@/lib/seed';

interface ShopState {
  products: Product[];
  coupons: Coupon[];
  socials: SocialLink[];
  orders: Order[];
  notifies: NotifyRequest[];
  about: AboutContent;
  user: User | null;
  adminUnlocked: boolean;

  setAbout: (a: AboutContent) => void;

  upsertProduct: (p: Product) => void;
  deleteProduct: (id: string) => void;

  upsertCoupon: (c: Coupon) => void;
  deleteCoupon: (id: string) => void;
  consumeCoupon: (code: string) => void;

  upsertSocial: (s: SocialLink) => void;
  deleteSocial: (id: string) => void;

  addOrder: (o: Order) => void;
  setOrderStatus: (id: string, status: OrderStatus) => void;

  addNotify: (n: NotifyRequest) => void;

  login: (u: User) => void;
  logout: () => void;
  unlockAdmin: (ok: boolean) => void;

  resetDemo: () => void;
}

const initial = {
  products: seedProducts,
  coupons: seedCoupons,
  socials: seedSocials,
  orders: [] as Order[],
  notifies: [] as NotifyRequest[],
  about: seedAbout,
  user: null as User | null,
  adminUnlocked: false,
};

export const useShop = create<ShopState>()(
  persist(
    (set) => ({
      ...initial,

      upsertProduct: (p) =>
        set((s) => {
          const i = s.products.findIndex((x) => x.id === p.id);
          if (i === -1) return { products: [...s.products, p] };
          const next = [...s.products];
          next[i] = p;
          return { products: next };
        }),
      deleteProduct: (id) => set((s) => ({ products: s.products.filter((p) => p.id !== id) })),

      upsertCoupon: (c) =>
        set((s) => {
          const i = s.coupons.findIndex((x) => x.id === c.id);
          if (i === -1) return { coupons: [...s.coupons, c] };
          const next = [...s.coupons];
          next[i] = c;
          return { coupons: next };
        }),
      deleteCoupon: (id) => set((s) => ({ coupons: s.coupons.filter((c) => c.id !== id) })),
      consumeCoupon: (code) =>
        set((s) => ({
          coupons: s.coupons.map((c) =>
            c.code.toUpperCase() === code.toUpperCase() ? { ...c, usedCount: c.usedCount + 1 } : c
          ),
        })),

      upsertSocial: (so) =>
        set((s) => {
          const i = s.socials.findIndex((x) => x.id === so.id);
          if (i === -1) return { socials: [...s.socials, so] };
          const next = [...s.socials];
          next[i] = so;
          return { socials: next };
        }),
      deleteSocial: (id) => set((s) => ({ socials: s.socials.filter((x) => x.id !== id) })),

      addOrder: (o) => set((s) => ({ orders: [o, ...s.orders] })),
      setOrderStatus: (id, status) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) })),

      addNotify: (n) => set((s) => ({ notifies: [n, ...s.notifies] })),

      setAbout: (a) => set({ about: a }),

      login: (u) => set({ user: u }),
      logout: () => set({ user: null }),
      unlockAdmin: (ok) => set({ adminUnlocked: ok }),

      resetDemo: () => set({ ...initial }),
    }),
    {
      name: 'aura-shop-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        products: s.products,
        coupons: s.coupons,
        socials: s.socials,
        orders: s.orders,
        notifies: s.notifies,
        about: s.about,
        user: s.user,
      }),
    }
  )
);
