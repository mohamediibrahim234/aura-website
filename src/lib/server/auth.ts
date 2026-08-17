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

/** Password reset: link dies after 30 minutes, 3 requests per email per hour. */
export const RESET_TTL_MS = 30 * 60 * 1000;
export const RESET_MAX_PER_HOUR = 3;
export const RESET_RATE_WINDOW_MS = 60 * 60 * 1000;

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

// ---------------------------------------------------------------- password reset

/**
 * Rate limit is keyed on the email alone and is checked BEFORE the account is looked up,
 * so an address that does not exist is throttled exactly like one that does. Throttling
 * only real accounts would turn this endpoint into an account-existence oracle.
 */
export async function checkResetRate(email: string) {
  const db = await readDb();
  const key = `reset:${normaliseEmail(email)}`;
  const b = db.attempts.find((a) => a.key === key);
  if (!b) return { limited: false, retryAfterMs: 0 };

  const age = Date.now() - new Date(b.firstFailAt).getTime();
  if (age > RESET_RATE_WINDOW_MS) return { limited: false, retryAfterMs: 0 };
  if (b.fails < RESET_MAX_PER_HOUR) return { limited: false, retryAfterMs: 0 };
  return { limited: true, retryAfterMs: RESET_RATE_WINDOW_MS - age };
}

export async function recordResetRequest(email: string) {
  await update((db) => {
    const key = `reset:${normaliseEmail(email)}`;
    const now = Date.now();
    let b = db.attempts.find((a) => a.key === key);
    if (!b || now - new Date(b.firstFailAt).getTime() > RESET_RATE_WINDOW_MS) {
      if (b) db.attempts = db.attempts.filter((a) => a.key !== key);
      b = { key, fails: 0, firstFailAt: new Date(now).toISOString(), lockedUntil: null };
      db.attempts.push(b);
    }
    b.fails += 1;
  });
}

/** Returns the raw token to put in the emailed link; only its hash is stored. */
export async function createResetToken(adminId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + RESET_TTL_MS).toISOString();
  await update((db) => {
    const now = Date.now();
    // Drop this admin's earlier live tokens: requesting a new link should retire the old
    // one, and expired rows should not accumulate.
    db.resets = db.resets.filter(
      (r) => r.adminId !== adminId && new Date(r.expiresAt).getTime() > now
    );
    db.resets.push({
      tokenHash: sha256(token),
      adminId,
      createdAt: new Date(now).toISOString(),
      expiresAt,
      usedAt: null,
    });
  });
  return { token, expiresAt };
}

export type ResetCheck =
  | { ok: true; adminId: string; email: string }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' };

/** Look at a token without consuming it — used to render the form or an error. */
export async function inspectResetToken(token: string): Promise<ResetCheck> {
  if (!token) return { ok: false, reason: 'invalid' };
  const db = await readDb();
  const r = db.resets.find((x) => x.tokenHash === sha256(token));
  if (!r) return { ok: false, reason: 'invalid' };
  if (r.usedAt) return { ok: false, reason: 'used' };
  if (new Date(r.expiresAt).getTime() <= Date.now()) return { ok: false, reason: 'expired' };
  const admin = db.admins.find((a) => a.id === r.adminId);
  if (!admin) return { ok: false, reason: 'invalid' };
  return { ok: true, adminId: admin.id, email: admin.email };
}

/**
 * Redeem a token and set the new password in one locked read-modify-write, so two
 * simultaneous submissions of the same link cannot both succeed.
 *
 * Also ends every session for that account: the whole point of a reset is that someone may
 * have had access, and leaving their cookie working would defeat it.
 */
export async function consumeResetToken(
  token: string,
  passwordHash: string
): Promise<ResetCheck> {
  return update((db) => {
    const r = db.resets.find((x) => x.tokenHash === sha256(token));
    if (!r) return { ok: false, reason: 'invalid' } as ResetCheck;
    if (r.usedAt) return { ok: false, reason: 'used' } as ResetCheck;
    if (new Date(r.expiresAt).getTime() <= Date.now()) {
      return { ok: false, reason: 'expired' } as ResetCheck;
    }
    const admin = db.admins.find((a) => a.id === r.adminId);
    if (!admin) return { ok: false, reason: 'invalid' } as ResetCheck;

    r.usedAt = new Date().toISOString();
    admin.passwordHash = passwordHash;
    admin.updatedAt = new Date().toISOString();

    db.sessions = db.sessions.filter((s) => s.adminId !== admin.id);
    // Clear login lockouts too, otherwise a reset triggered by repeated failed logins
    // leaves the owner locked out of the password they just set.
    const keys = new Set([`email:${normaliseEmail(admin.email)}`]);
    db.attempts = db.attempts.filter((a) => !keys.has(a.key));

    return { ok: true, adminId: admin.id, email: admin.email } as ResetCheck;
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

/**
 * LAN testing escape hatch, off unless explicitly set.
 *
 * A Secure cookie is only stored over HTTPS — browsers exempt localhost, but not
 * http://192.168.x.x. Without this, signing in from a phone on the same network returns
 * 200, stores nothing, and bounces straight back to the login form with no error.
 *
 * Set ALLOW_INSECURE_COOKIES=1 in .env.local (gitignored) for that case only. It must
 * never be set on a public deployment: the session cookie would then travel in clear text.
 */
const allowInsecureCookies = process.env.ALLOW_INSECURE_COOKIES === '1';

if (allowInsecureCookies && process.env.NODE_ENV === 'production') {
  console.warn(
    '\n[auth] ALLOW_INSECURE_COOKIES=1 — session cookies are NOT marked Secure.\n' +
      '[auth] Intended for LAN testing over plain HTTP. Never set this in production.\n'
  );
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true, // unreadable from JavaScript, so XSS cannot exfiltrate it
    sameSite: 'lax' as const, // blocks cross-site form posts riding the session
    secure: process.env.NODE_ENV === 'production' && !allowInsecureCookies,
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

export type DeleteResult =
  | { ok: true; email: string }
  | { ok: false; reason: 'not-found' | 'self' | 'last' };

/**
 * Remove an admin. Both guards live inside the locked update, not in the route and not in
 * the UI, so they hold even against a hand-crafted request or two concurrent deletes:
 *
 *   - you cannot remove the account you are signed in as
 *   - you cannot remove the last remaining account, which would leave the panel with no
 *     way back in
 *
 * Their sessions and any live reset links go too, so a removed admin loses access at once
 * rather than when their cookie happens to expire.
 */
export async function deleteAdmin(id: string, actingAdminId: string): Promise<DeleteResult> {
  return update((db) => {
    const target = db.admins.find((a) => a.id === id);
    if (!target) return { ok: false, reason: 'not-found' } as DeleteResult;
    if (target.id === actingAdminId) return { ok: false, reason: 'self' } as DeleteResult;
    if (db.admins.length <= 1) return { ok: false, reason: 'last' } as DeleteResult;

    db.admins = db.admins.filter((a) => a.id !== id);
    db.sessions = db.sessions.filter((s) => s.adminId !== id);
    db.resets = db.resets.filter((r) => r.adminId !== id);
    db.attempts = db.attempts.filter(
      (a) => a.key !== `email:${normaliseEmail(target.email)}` &&
             a.key !== `reset:${normaliseEmail(target.email)}`
    );

    return { ok: true, email: target.email } as DeleteResult;
  });
}

export type AdminSummary = { id: string; email: string; createdAt: string };

/** Listing for the admin panel. Never includes password hashes. */
export async function listAdmins(): Promise<AdminSummary[]> {
  const db = await readDb();
  return db.admins
    .map((a) => ({ id: a.id, email: a.email, createdAt: a.createdAt }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Best-effort client IP behind a proxy; falls back to a constant so throttling still works. */
export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}
