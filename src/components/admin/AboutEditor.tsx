'use client';

import { useState } from 'react';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import { seedAbout } from '@/lib/seed';
import type { AboutContent } from '@/lib/types';
import { Cross } from '@/components/Icons';

const uid = () => Math.random().toString(36).slice(2, 9);

function Row({
  label,
  value,
  onChange,
  rtl = false,
  rows,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rtl?: boolean;
  rows?: number;
}) {
  return (
    <div>
      <label className="eyebrow !text-bone-faint">{label}</label>
      {rows ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          dir={rtl ? 'rtl' : undefined}
          className="field mt-2 resize-none"
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          dir={rtl ? 'rtl' : undefined}
          className="field mt-2"
        />
      )}
    </div>
  );
}

export default function AboutEditor({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const about = useShop((s) => s.about);
  const setAbout = useShop((s) => s.setAbout);

  const [draft, setDraft] = useState<AboutContent>(() => structuredClone(about));
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof AboutContent>(k: K, v: AboutContent[K]) => {
    setDraft((s) => ({ ...s, [k]: v }));
    setSaved(false);
  };

  const setSection = (i: number, patch: Partial<AboutContent['sections'][number]>) => {
    setDraft((s) => {
      const n = [...s.sections];
      n[i] = { ...n[i], ...patch };
      return { ...s, sections: n };
    });
    setSaved(false);
  };

  const isAr = locale === 'ar';

  return (
    <div className="max-w-4xl">
      <div className="grid gap-7 sm:grid-cols-2">
        <Row label={isAr ? 'العنوان (إنجليزي)' : 'Title (English)'} value={draft.titleEn} onChange={(v) => set('titleEn', v)} />
        <Row label={isAr ? 'العنوان (عربي)' : 'Title (Arabic)'} value={draft.titleAr} onChange={(v) => set('titleAr', v)} rtl />
        <Row label={isAr ? 'المقدمة (إنجليزي)' : 'Lead (English)'} value={draft.leadEn} onChange={(v) => set('leadEn', v)} rows={3} />
        <Row label={isAr ? 'المقدمة (عربي)' : 'Lead (Arabic)'} value={draft.leadAr} onChange={(v) => set('leadAr', v)} rows={3} rtl />
      </div>

      <div className="mt-12">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="eyebrow">{isAr ? 'الأقسام' : 'Sections'}</h3>
          <button
            onClick={() =>
              set('sections', [
                ...draft.sections,
                {
                  id: uid(),
                  n: String(draft.sections.length + 1).padStart(2, '0'),
                  titleEn: 'New section',
                  titleAr: 'قسم جديد',
                  bodyEn: '',
                  bodyAr: '',
                },
              ])
            }
            className="text-[11px] uppercase tracking-wide2 text-brass"
          >
            + {isAr ? 'إضافة قسم' : 'Add section'}
          </button>
        </div>

        <div className="space-y-6">
          {draft.sections.map((s, i) => (
            <div key={s.id} className="border border-bone/[0.1] p-5">
              <div className="mb-4 flex items-center justify-between">
                <input
                  value={s.n}
                  onChange={(e) => setSection(i, { n: e.target.value })}
                  aria-label="Number"
                  className="w-14 border-b border-bone/20 bg-transparent py-1 text-center font-display text-[13px] text-brass focus:border-brass focus:outline-none"
                />
                <button
                  onClick={() => set('sections', draft.sections.filter((x) => x.id !== s.id))}
                  className="text-bone-faint hover:text-brass"
                  aria-label={t.admin.delete}
                >
                  <Cross className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <Row label={isAr ? 'العنوان (إنجليزي)' : 'Heading (English)'} value={s.titleEn} onChange={(v) => setSection(i, { titleEn: v })} />
                <Row label={isAr ? 'العنوان (عربي)' : 'Heading (Arabic)'} value={s.titleAr} onChange={(v) => setSection(i, { titleAr: v })} rtl />
                <Row label={isAr ? 'النص (إنجليزي)' : 'Body (English)'} value={s.bodyEn} onChange={(v) => setSection(i, { bodyEn: v })} rows={4} />
                <Row label={isAr ? 'النص (عربي)' : 'Body (Arabic)'} value={s.bodyAr} onChange={(v) => setSection(i, { bodyAr: v })} rows={4} rtl />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-7 sm:grid-cols-2">
        <Row label={isAr ? 'الخاتمة (إنجليزي)' : 'Closing line (English)'} value={draft.closingEn} onChange={(v) => set('closingEn', v)} rows={2} />
        <Row label={isAr ? 'الخاتمة (عربي)' : 'Closing line (Arabic)'} value={draft.closingAr} onChange={(v) => set('closingAr', v)} rows={2} rtl />
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <button
          onClick={() => {
            setAbout(draft);
            setSaved(true);
          }}
          className="btn-brass"
        >
          {t.admin.save}
        </button>
        <button
          onClick={() => {
            setDraft(structuredClone(seedAbout));
            setSaved(false);
          }}
          className="btn-ghost"
        >
          {isAr ? 'استعادة النص الأصلي' : 'Restore default copy'}
        </button>
        {saved && <span className="text-[13px] text-brass">{isAr ? 'تم الحفظ' : 'Saved'}</span>}
      </div>
    </div>
  );
}
