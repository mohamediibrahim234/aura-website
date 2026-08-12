import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE,
  checkLock,
  clearFailures,
  clientIp,
  createSession,
  findAdminByEmail,
  recordFailure,
  sessionCookieOptions,
  verifyPassword,
} from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * A real hash at the real cost factor, compared against when the email is unknown so that
 * path takes the same time as a genuine miss. Generated at boot, never a valid credential.
 */
const DUMMY_HASH = bcrypt.hashSync(Math.random().toString(36), 12);

const minutes = (ms: number) => Math.max(1, Math.ceil(ms / 60000));

export async function POST(req: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const email = (body.email ?? '').trim();
  const password = body.password ?? '';
  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
  }

  const ip = clientIp(req);

  const lock = await checkLock(email, ip);
  if (lock.locked) {
    return NextResponse.json(
      {
        error: `Too many failed attempts. Try again in ${minutes(lock.retryAfterMs)} minute(s).`,
        lockedFor: lock.retryAfterMs,
      },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(lock.retryAfterMs / 1000)) } }
    );
  }

  const admin = await findAdminByEmail(email);

  // Always run a bcrypt comparison, even for an unknown email. Skipping it would return
  // noticeably faster and let an attacker enumerate which addresses are real.
  const ok = admin
    ? await verifyPassword(password, admin.passwordHash)
    : (await verifyPassword(password, DUMMY_HASH), false);

  if (!admin || !ok) {
    const { lockedMs } = await recordFailure(email, ip);
    // The message never distinguishes "no such account" from "wrong password".
    return NextResponse.json(
      {
        error: lockedMs
          ? `Too many failed attempts. Try again in ${minutes(lockedMs)} minute(s).`
          : 'Incorrect email or password.',
      },
      { status: lockedMs ? 429 : 401 }
    );
  }

  await clearFailures(email, ip);
  const { token, expiresAt } = await createSession(admin.id);

  const res = NextResponse.json({ ok: true, email: admin.email });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(new Date(expiresAt)));
  return res;
}
