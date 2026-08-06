'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Cropper, { type Area } from 'react-easy-crop';

/** Product cards and the detail page both use aspect-[4/5]; the crop is locked to match. */
export const PRODUCT_ASPECT = 4 / 5;

/** Longest edge of the exported image. Cards render ~460px wide, so 1000 covers 2x. */
const MAX_OUT = 1000;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    // Same-origin uploads, but this keeps the canvas untainted if the URL ever changes.
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('could not load image'));
    img.src = src;
  });
}

/** Render the selected area to a canvas and export it. WebP keeps alpha and stays small. */
async function cropToBlob(src: string, area: Area): Promise<Blob> {
  const img = await loadImage(src);

  const scale = Math.min(1, MAX_OUT / Math.max(area.width, area.height));
  const w = Math.max(1, Math.round(area.width * scale));
  const h = Math.max(1, Math.round(area.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, w, h);

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.92));
  if (blob) return blob;

  // Safari versions without WebP encoding fall back to PNG.
  const png = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  if (!png) throw new Error('could not export the crop');
  return png;
}

export default function CropModal({
  src,
  title,
  onCancel,
  onConfirm,
}: {
  src: string;
  title: string;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onCancel]);

  async function confirm() {
    if (!area) return;
    setBusy(true);
    setError(null);
    try {
      onConfirm(await cropToBlob(src, area));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'crop failed');
      setBusy(false);
    }
  }

  if (!mounted) return null;

  // Portalled to <body> on purpose. Rendered in place it would sit inside
  // <main class="relative z-10">, whose stacking context traps z-[200] — the footer then
  // paints over the dialog and swallows clicks on "Save crop".
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/90 p-4 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-lg flex-col border border-bone/[0.12] bg-ink-800">
        <div className="flex items-center justify-between border-b border-bone/[0.1] px-5 py-4">
          <h2 className="text-[12px] uppercase tracking-wide2 text-brass">{title}</h2>
          <span className="text-[11px] text-bone-faint">4 : 5</span>
        </div>

        <div className="relative h-[52vh] min-h-[280px] w-full bg-ink">
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            minZoom={0.5}
            maxZoom={4}
            zoomSpeed={0.2}
            aspect={PRODUCT_ASPECT}
            restrictPosition={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
            objectFit="contain"
          />
        </div>

        <div className="px-5 py-4">
          <label className="flex items-center gap-4">
            <span className="text-[10px] uppercase tracking-wide2 text-bone-faint">Zoom</span>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Zoom"
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-bone/15 accent-[#C2A15C]"
            />
            <span className="w-10 text-end text-[11px] tabular-nums text-bone-dim">
              {zoom.toFixed(1)}×
            </span>
          </label>

          <p className="mt-3 text-[11px] leading-relaxed text-bone-faint">
            Drag the image to reposition. Zoom out below 1× to pull in more of the frame.
          </p>

          {error && <p className="mt-3 text-[12px] text-brass">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 border-t border-bone/[0.1] px-5 py-4">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost !px-6 !py-3">
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy || !area}
            className="btn-brass !px-6 !py-3"
          >
            {busy ? 'Saving…' : 'Save crop'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
