'use client';

import { useEffect, useRef, useState } from 'react';
import CropModal from './CropModal';

const ACCEPT = 'image/png,image/jpeg,image/webp';

/** Resolve only once the URL genuinely renders. A 200 from the upload endpoint means the
 *  bytes were written, not that the image is reachable — those are different failures. */
function probe(url: string) {
  return new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = `${url}?probe=${Date.now()}`;
  });
}

export default function ImageUpload({
  value,
  onUploaded,
  label = 'Upload',
}: {
  value: string;
  onUploaded: (url: string) => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);

  // Source shown in the crop editor: an object URL for a fresh pick, or the stored
  // image URL when re-cropping something already saved.
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropTitle, setCropTitle] = useState('Crop image');
  const objectUrl = useRef<string | null>(null);

  const releaseObjectUrl = () => {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
  };
  useEffect(() => releaseObjectUrl, []);

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset immediately so picking the same file twice still fires onChange.
    e.target.value = '';
    if (!file) return;

    setError(null);
    setBroken(false);
    releaseObjectUrl();
    objectUrl.current = URL.createObjectURL(file);
    setCropTitle('Crop image');
    setCropSrc(objectUrl.current);
  }

  function startRecrop() {
    if (!value) return;
    setError(null);
    // Cache-bust so the editor never re-crops a stale cached copy.
    setCropTitle('Re-crop image');
    setCropSrc(`${value}?v=${Date.now()}`);
  }

  async function uploadCropped(blob: Blob) {
    setCropSrc(null);
    releaseObjectUrl();
    setBusy(true);
    setError(null);
    try {
      const ext = blob.type === 'image/png' ? 'png' : 'webp';
      const fd = new FormData();
      fd.append('file', new File([blob], `product.${ext}`, { type: blob.type }));

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: fd,
        headers: { 'x-admin-passcode': process.env.NEXT_PUBLIC_ADMIN_PASSCODE || 'aura' },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'upload failed');

      if (!(await probe(data.url))) {
        throw new Error('saved, but the image will not load — check the server');
      }
      onUploaded(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'upload failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        {/* Preview uses the same 4:5 box as the storefront card, so what you see here
            is the framing the shop grid will show. */}
        <span className="card-paper relative flex h-14 w-[45px] shrink-0 items-center justify-center">
          {value ? (
            <img
              key={value}
              src={value}
              alt=""
              onLoad={() => setBroken(false)}
              onError={() => setBroken(true)}
              className={`h-full w-full object-contain p-0.5 ${broken ? 'opacity-0' : ''}`}
            />
          ) : null}
          {broken && (
            <span className="absolute inset-0 flex items-center justify-center text-[9px] text-ink/50">
              ✕
            </span>
          )}
        </span>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          onChange={pickFile}
          className="hidden"
          aria-hidden
          tabIndex={-1}
        />

        <span className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="whitespace-nowrap border border-bone/20 px-3 py-1.5 text-[11px] uppercase tracking-wide2
                       text-bone-dim transition-colors hover:border-brass hover:text-brass disabled:opacity-40"
          >
            {busy ? '…' : label}
          </button>

          {value && !broken && (
            <button
              type="button"
              onClick={startRecrop}
              disabled={busy}
              className="whitespace-nowrap border border-brass/30 px-3 py-1.5 text-[11px] uppercase
                         tracking-wide2 text-brass transition-colors hover:border-brass disabled:opacity-40"
            >
              Re-crop
            </button>
          )}
        </span>

        {error && <span className="max-w-[13rem] text-[11px] leading-tight text-brass">{error}</span>}
        {!error && broken && <span className="text-[11px] text-brass">image not loading</span>}
      </div>

      {cropSrc && (
        <CropModal
          src={cropSrc}
          title={cropTitle}
          onCancel={() => {
            setCropSrc(null);
            releaseObjectUrl();
          }}
          onConfirm={uploadCropped}
        />
      )}
    </>
  );
}
