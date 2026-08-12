import 'server-only';

import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { readDb, update, type Admin, type Db } from './store';

export const SESSION_COOKIE = 'aura_admin_session';

const BCRYPT_ROUNDS = 12;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** Brute-force policy: 5 failures inside 15 minutes locks that identity out for 15 minutes. */
export const MAX_FAILS = 5;
export const WINDOW_MS = 15 * 60 * 1000;
export const LOCKOUT_MS = 15 * 60 * 1000;

export const normaliseEmail = (email: string) => email.trim().toLowerCase();

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

export const hashPassword = (plain: string) => bcrypt.hash(plain, BCRYPT_ROUNDS);

/** Constant-time compare so a wrong password cannot be found by timing the response. */
export async function verifyPassword(plain: string, hash: string) {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < 12) return 'Password must be at least 12 characters.';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) return 'Password needs upper and lower case letters.';
  if (!/[0-9]/.test(pw)) return 'Password needs at least one number.';
  return null;
}

export function generatePassword(len = 20) {
  // Ambiguous glyphs removed so the password survives being read aloud or retyped.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_=+';
  const bytes = randomBytes(len * 2);
  let out = '';
  for (let i = 0; out.length < len && i < bytes.length; i++) {
    const c = alphabet[bytes[i] % alphabet.length];
    out += c;
  }
  return out;
}

// ---------------------------------------------------------------- rate limiting

function bucket(db: Db, key: string) {
  let b = db.attempts.find((a) => a.key === key);
  if (!b) {
    b = { key, fails: 0, firstFailAt: new Date().toISOString(), lockedUntil: null };
    db.attempts.push(b);
  }
  return b;
}

/** Milliseconds remaining on a lockout, or 0. Expired windows reset as a side effect. */
function lockRemaining(db: Db, key: string, now = Date.now()) {
  const b = db.attempts.find((a) => a.key === key);
  if (!b) return 0;
  if (b.lockedUntil) {
    const left = new Date(b.lockedUntil).getTime() - now;
    if (left > 0) return left;
    b.fails = 0;
    b.lockedUntil = null;
    b.firstFailAt = new Date(now).toISOString();
    return 0;
  }
  if (now - new Date(b.firstFailAt).getTime() > WINDOW_MS) {
    b.fails = 0;
    b.firstFailAt = new Date(now).toISOString();
  }
  return 0;
}

/**
 * Throttle on email AND IP independently. Email alone lets one attacker lock a known admin
 * out on purpose; IP alone lets a botnet spread guesses across many addresses.
 */
export async function checkLock(email: string, ip: string) {
  const db = await readDb();
  const now = Date.now();
  const left = Math.max(
    lockRemaining(db, `email:${normaliseEmail(email)}`, now),
    lockRemaining(db, `ip:${ip}`, now)
  );
  return { locked: left > 0, retryAfterMs: left };
}

export async function recordFailure(email: string, ip: string) {
  return update((db) => {
    const now = Date.now();
    let lockedMs = 0;
    for (const key of [`email:${normaliseEmail(email)}`, `ip:${ip}`]) {
      lockRemaining(db, key, now); // rolls the window over if it has expired
      const b = bucket(db, key);
      b.fails += 1;
      if (b.fails >= MAX_FAILS) {
        b.lockedUntil = new Date(now + LOCKOUT_MS).toISOString();
        lockedMs = LOCKOUT_MS;
      }
    }
    return { lockedMs };
  });
}

export async function clearFailures(email: string, ip: string) {
  await update((db) => {
    const keys = new Set([`email:${normaliseEmail(email)}`, `ip:${ip}`]);
    db.attempts = db.attempts.filter((a) => !keys.has(a.key));
  });
}

// ---------------------------------------------------------------- sessions

function pruneSessions(db: Db) {
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
}

/** Returns the raw token; only its hash is stored. */
export async function createSession(adminId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await update((db) => {
    pruneSessions(db);
    db.sessions.push({
      tokenHash: sha256(token),
      adminId,
      createdAt: new Date().toISOString(),
      expiresAt,
    });
  });
  return { token, expiresAt };
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  const h = sha256(token);
  await update((db) => {
    db.sessions = db.sessions.filter((s) => s.tokenHash !== h);
  });
}

/** Invalidate every session for an admin — used after an email or password change. */
export async function destroyAllSessions(adminId: string, keepToken?: string) {
  const keep = keepToken ? sha256(keepToken) : null;
  await update((db) => {
    db.sessions = db.sessions.filter((s) => s.adminId !== adminId || s.tokenHash === keep);
  });
}

export type SafeAdmin = { id: string; email: string };

export async function adminFromToken(token: string | undefined): Promise<SafeAdmin | null> {
  if (!token) return null;
  const db = await readDb();
  const wanted = Buffer.from(sha256(token));
  const session = db.sessions.find((s) => {
    const candidate = Buffer.from(s.tokenHash);
    return candidate.length === wanted.length && timingSafeEqual(candidate, wanted);
  });
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) return null;
  const admin = db.admins.find((a) => a.id === session.adminId);
  return admin ? { id: admin.id, email: admin.email } : null;
}

/** The gate used by server components and API routes. Reads the httpOnly cookie. */
export async function currentAdmin(): Promise<SafeAdmin | null> {
  return adminFromToken(cookies().get(SESSION_COOKIE)?.value);
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true, // unreadable from JavaScript, so XSS cannot exfiltrate it
    sameSite: 'lax' as const, // blocks cross-site form posts riding the session
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires,
  };
}

// ---------------------------------------------------------------- admins

export async function findAdminByEmail(email: string): Promise<Admin | null> {
  const db = await readDb();
  const wanted = normaliseEmail(email);
  return db.admins.find((a) => normaliseEmail(a.email) === wanted) ?? null;
}

export async function createAdmin(email: string, password: string) {
  const hash = await hashPassword(password);
  return update((db) => {
    const wanted = normaliseEmail(email);
    if (db.admins.some((a) => normaliseEmail(a.email) === wanted)) {
      throw new Error('An admin with that email already exists.');
    }
    const admin: Admin = {
      id: randomBytes(8).toString('hex'),
      email: wanted,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.admins.push(admin);
    return { id: admin.id, email: admin.email };
  });
}

export async function updateAdmin(
  adminId: string,
  changes: { email?: string; passwordHash?: string }
) {
  return update((db) => {
    const admin = db.admins.find((a) => a.id === adminId);
    if (!admin) throw new Error('Account not found.');
    if (changes.email) {
      const wanted = normaliseEmail(changes.email);
      if (db.admins.some((a) => a.id !== adminId && normaliseEmail(a.email) === wanted)) {
        throw new Error('An admin with that email already exists.');
      }
      admin.email = wanted;
    }
    if (changes.passwordHash) admin.passwordHash = changes.passwordHash;
    admin.updatedAt = new Date().toISOString();
    return { id: admin.id, email: admin.email };
  });
}

/** Where order notifications go: every admin on file. */
export async function adminEmails(): Promise<string[]> {
  const db = await readDb();
  return db.admins.map((a) => a.email);
}

/** Best-effort client IP behind a proxy; falls back to a constant so throttling still works. */
export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}
