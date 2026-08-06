import { randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 8 * 1024 * 1024;
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'images', 'products');

/** Sniff the real type from magic bytes — the client-supplied MIME is not trusted. */
function sniff(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export async function POST(req: Request) {
  // Demo-grade gate matching the admin passcode. This is NOT real auth — it only stops
  // the endpoint being trivially open. Replace with a server session before launch.
  const expected = process.env.NEXT_PUBLIC_ADMIN_PASSCODE || 'aura';
  if (req.headers.get('x-admin-passcode') !== expected) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'invalid form data' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'no file' }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: 'empty file' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'file too large (max 8MB)' }, { status: 413 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (!kind) {
    return NextResponse.json({ error: 'only png, jpg or webp images are allowed' }, { status: 415 });
  }

  // Filename is generated server-side. The client-supplied name is used only as a
  // sanitised hint, so it can never contain path separators or traversal segments.
  const hint = path
    .basename(file.name || 'image')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'image';

  const filename = `${hint}-${Date.now().toString(36)}${randomBytes(4).toString('hex')}.${kind}`;

  await mkdir(UPLOAD_DIR, { recursive: true });
  const dest = path.join(UPLOAD_DIR, filename);

  // Belt and braces: confirm the resolved path is still inside the upload dir.
  if (path.relative(UPLOAD_DIR, dest).startsWith('..')) {
    return NextResponse.json({ error: 'invalid path' }, { status: 400 });
  }

  await writeFile(dest, buf);

  return NextResponse.json({ url: `/images/products/${filename}` });
}
