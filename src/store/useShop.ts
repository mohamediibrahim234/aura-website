'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AboutContent, NotifyRequest, User } from '@/lib/types';
import { seedAbout } from '@/lib/seed';

/**
 * What's left after the Supabase migration: genuinely client-only concerns that were
 * never commerce data. Products, coupons, orders and social links now live in Postgres
 * and are fetched where they're used — see `src/lib/supabase/`, the admin API routes
 * under `src/app/api/admin/`, and `/api/checkout`.
 *
 * `notifies` (the "Notify me" / newsletter capture) stays local for now — it was never
 * part of the requested schema and is documented in the README as not yet posted
 * anywhere real.
 */
interface ShopState {
  notifies: NotifyRequest[];
  about: AboutContent;
  user: User | null;
  /**
   * Order numbers THIS browser has itself completed checkout for. This is what scopes
   * "My Account" order history now that orders live in one shared Postgres table rather
   * than one localStorage per browser.
   *
   * Before the Supabase migration, filtering orders by `userEmail` was safe because each
   * browser only ever held its own orders — there was nothing to leak. An API that
   * looked up orders by email against a shared database would let anyone browse any
   * customer's order history (items, address, phone) just by knowing their email, which
   * is a real exposure this migration would otherwise introduce. Tracking order numbers
   * locally instead means the account page can only ever ask the server for orders this
   * device actually placed — the same "does this order number check out" trust model
   * the confirmation page already uses, not a new one.
   */
  myOrderNumbers: string[];

  setAbout: (a: AboutContent) => void;
  addNotify: (n: NotifyRequest) => void;
  addMyOrderNumber: (orderNumber: string) => void;
  login: (u: User) => void;
  logout: () => void;
}

const initial = {
  notifies: [] as NotifyRequest[],
  about: seedAbout,
  user: null as User | null,
  myOrderNumbers: [] as string[],
};

export const useShop = create<ShopState>()(
  persist(
    (set) => ({
      ...initial,

      addNotify: (n) => set((s) => ({ notifies: [n, ...s.notifies] })),
      addMyOrderNumber: (orderNumber) =>
        set((s) =>
          s.myOrderNumbers.includes(orderNumber)
            ? s
            : { myOrderNumbers: [orderNumber, ...s.myOrderNumbers].slice(0, 200) }
        ),

      setAbout: (a) => set({ about: a }),

      login: (u) => set({ user: u }),
      logout: () => set({ user: null }),
    }),
    {
      name: 'aura-shop-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        notifies: s.notifies,
        about: s.about,
        user: s.user,
        myOrderNumbers: s.myOrderNumbers,
      }),
    }
  )
);
