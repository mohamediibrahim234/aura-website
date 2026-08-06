'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { CartLine } from '@/lib/types';

interface CartState {
  lines: CartLine[];
  couponCode: string | null;
  add: (productId: string, colourId: string, sizeId: string, qty: number, max: number) => void;
  setQty: (key: string, qty: number, max: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setCoupon: (code: string | null) => void;
}

const lineKey = (p: string, c: string, s: string) => `${p}|${c}|${s}`;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      couponCode: null,

      add: (productId, colourId, sizeId, qty, max) =>
        set((s) => {
          const key = lineKey(productId, colourId, sizeId);
          const i = s.lines.findIndex((l) => l.key === key);
          if (i === -1) {
            return { lines: [...s.lines, { key, productId, colourId, sizeId, qty: Math.min(qty, max) }] };
          }
          const next = [...s.lines];
          next[i] = { ...next[i], qty: Math.min(next[i].qty + qty, max) };
          return { lines: next };
        }),

      setQty: (key, qty, max) =>
        set((s) => ({
          lines: s.lines
            .map((l) => (l.key === key ? { ...l, qty: Math.max(0, Math.min(qty, max)) } : l))
            .filter((l) => l.qty > 0),
        })),

      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      clear: () => set({ lines: [], couponCode: null }),
      setCoupon: (code) => set({ couponCode: code }),
    }),
    {
      name: 'aura-cart-v1',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
