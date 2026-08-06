import { createReadStream, statSync } from 'fs';
import { access } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'images', 'products');

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function toWebStream(nodeStream: NodeJS.ReadableStream) {
  return new ReadableStream({
    start(controller) {
      nodeStream.on('data', (c) => controller.enqueue(new Uint8Array(c as Buffer)));
      nodeStream.on('end', () => controller.close());
      nodeStream.on('error', (e) => controller.error(e));
    },
  });
}

/**
 * Serves admin-uploaded product images.
 *
 * `next start` snapshots the contents of public/ once at boot, so a file written after
 * the server starts is never served by the static handler — it 404s until restart. This
 * route reads from disk per request, so uploads work immediately.
 *
 * Files that existed at boot are still served by the fast static handler; this only runs
 * as the fallback, which is why the URL shape is unchanged and existing product data
 * keeps working.
 */
export async function GET(
  _req: Request,
  { params }: { params: { file: string } }
) {
  const name = params.file;

  // Only a bare filename from a known charset — no separators, no traversal.
  if (!/^[a-zA-Z0-9._-]+$/.test(name) || name.includes('..')) {
    return new NextResponse('bad request', { status: 400 });
  }

  const ext = path.extname(name).toLowerCase();
  const type = TYPES[ext];
  if (!type) return new NextResponse('unsupported', { status: 415 });

  const full = path.join(UPLOAD_DIR, name);
  if (path.relative(UPLOAD_DIR, full).startsWith('..')) {
    return new NextResponse('bad request', { status: 400 });
  }

  try {
    await access(full);
  } catch {
    return new NextResponse('not found', { status: 404 });
  }

  const { size, mtimeMs } = statSync(full);
  const stream = toWebStream(createReadStream(full));

  return new NextResponse(stream as unknown as BodyInit, {
    headers: {
      'Content-Type': type,
      'Content-Length': String(size),
      // Filenames are content-unique (timestamp + random), so they can be cached hard.
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: `"${mtimeMs}-${size}"`,
    },
  });
}
