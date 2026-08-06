'use client';

import { useEffect, useState } from 'react';

interface Toast {
  id: number;
  title: string;
  sub?: string;
  image?: string;
}

let push: ((t: Omit<Toast, 'id'>) => void) | null = null;

export function toast(t: { title: string; sub?: string; image?: string }) {
  push?.(t);
}

export default function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);

  useEffect(() => {
    push = (t) => {
      const id = Date.now() + Math.random();
      setItems((s) => [...s, { ...t, id }]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 3600);
    };
    return () => {
      push = null;
    };
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-6 end-6 z-[120] flex flex-col items-end gap-3">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className="toast-in pointer-events-auto flex items-center gap-3 border border-brass/25 bg-ink-800/95 px-4 py-3 shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur-sm"
        >
          {t.image ? (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-paper">
              <img src={t.image} alt="" className="h-9 w-9 object-contain" />
            </span>
          ) : null}
          <span className="min-w-0">
            <span className="block text-[12px] uppercase tracking-wide2 text-brass">{t.title}</span>
            {t.sub ? <span className="block truncate text-[13px] text-bone-dim">{t.sub}</span> : null}
          </span>
        </div>
      ))}

      <style jsx>{`
        .toast-in {
          animation: toastIn 520ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        @keyframes toastIn {
          from {
            opacity: 0;
            transform: translateY(14px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </div>
  );
}
