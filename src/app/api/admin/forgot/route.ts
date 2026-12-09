import { NextResponse } from 'next/server';
import {
  RESET_TTL_MS,
  checkResetRate,
  createResetToken,
  findAdminByEmail,
  recordResetRequest,
} from '@/lib/server/auth';
import { sendPasswordReset } from '@/lib/server/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Identical for every outcome. Never says whether the address is on file. */
const GENERIC = 'If that email exists, we have sent a reset link.';

function originFrom(req: Request): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && !configured.includes('example')) return configured.replace(/\/$/, '');
  // In production the link must never be built from request headers: a forged
  // Host / X-Forwarded-Host would send the admin a reset link pointing at the
  // attacker's domain, leaking the token. Set NEXT_PUBLIC_SITE_URL instead.
  if (process.env.NODE_ENV === 'production') return null;
  // Dev only: fall back to the request's own origin so links work locally.
  const proto = req.headers.get('x-forwarded-proto') || 'http';
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export async function POST(req: Request) {
  let body: { email?: string; locale?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const email = (body.email ?? '').trim();
  const locale = body.locale === 'ar' ? 'ar' : 'en';
  if (!email) {
    return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
  }

  // Throttle before the lookup, so a real address and an unknown one behave identically.
  const rate = await checkResetRate(email);
  if (rate.limited) {
    return NextResponse.json(
      { error: 'Too many reset requests. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rate.retryAfterMs / 1000)) } }
    );
  }
  await recordResetRequest(email);

  const admin = await findAdminByEmail(email);
  const origin = originFrom(req);
  if (!origin) {
    console.error('[forgot] NEXT_PUBLIC_SITE_URL is not set; refusing to build a reset link from request headers.');
  }
  if (admin && origin) {
    const { token } = await createResetToken(admin.id);
    const url = `${origin}/${locale}/admin/reset-password?token=${encodeURIComponent(token)}`;
    await sendPasswordReset(admin.email, url, Math.round(RESET_TTL_MS / 60000));
  }

  // Same body and same status whether or not the account exists.
  return NextResponse.json({ ok: true, message: GENERIC });
}
