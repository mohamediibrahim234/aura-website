import 'server-only';

import { mkdir, readFile, rename, writeFile } from 'fs/promises';
import path from 'path';

/**
 * Server-side credential store.
 *
 * Deliberately the smallest thing that is actually secure: a JSON file outside `public/`,
 * written atomically. It holds ONLY admin identities, sessions and failed-login counters —
 * products, orders and customers still live in the browser's localStorage.
 *
 * Migrating to a real database later: see the checklist at the bottom of this file.
 */

export type Admin = {
  id: string;
  email: string;
  /** bcrypt hash. Never a plaintext password, never sent to the client. */
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
};

export type Session = {
  /** SHA-256 of the cookie value. A leaked store still cannot be replayed as a cookie. */
  tokenHash: string;
  adminId: string;
  createdAt: string;
  expiresAt: string;
};

/**
 * One bucket per identity being throttled. Two shapes share this collection, told apart by
 * key prefix: `email:` / `ip:` count failed logins and can lock out, while `reset:` counts
 * password-reset requests in a rolling window and never sets lockedUntil.
 */
export type Attempt = {
  key: string;
  fails: number;
  firstFailAt: string;
  lockedUntil: string | null;
};

/** A single-use password reset. Only the token's hash is stored. */
export type Reset = {
  tokenHash: string;
  adminId: string;
  createdAt: string;
  expiresAt: string;
  /** Set the moment it is redeemed, so the same link cannot work twice. */
  usedAt: string | null;
};

export type Db = {
  admins: Admin[];
  sessions: Session[];
  attempts: Attempt[];
  resets: Reset[];
};

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'admin.json');

const empty: Db = { admins: [], sessions: [], attempts: [], resets: [] };

/** Serialises writes so two concurrent requests cannot clobber each other's changes. */
let queue: Promise<unknown> = Promise.resolve();

export async function readDb(): Promise<Db> {
  try {
    const raw = await readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<Db>;
    return {
      admins: parsed.admins ?? [],
      sessions: parsed.sessions ?? [],
      attempts: parsed.attempts ?? [],
      resets: parsed.resets ?? [],
    };
  } catch {
    return { ...empty };
  }
}

async function writeDb(db: Db): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  // Write to a temp file then rename: a crash mid-write cannot truncate the real store.
  const tmp = `${DB_PATH}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  await rename(tmp, DB_PATH);
}

/** Read-modify-write under a lock. Always mutate the store through this. */
export function update<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const db = await readDb();
    const result = await fn(db);
    await writeDb(db);
    return result;
  };
  const next = queue.then(run, run);
  // Keep the chain alive even if a caller rejects.
  queue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

/**
 * TO MIGRATE TO A REAL DATABASE
 *
 * Replace this file's three collections with tables and keep the call sites unchanged:
 *
 *   admins   -> table, unique index on lower(email)
 *   sessions -> table, index on tokenHash, TTL/cron sweep on expiresAt
 *   resets   -> table, index on tokenHash, sweep on expiresAt; keep usedAt (redeeming a
 *               token must be a single UPDATE ... WHERE usedAt IS NULL, so two concurrent
 *               requests cannot both consume the same link)
 *   attempts -> Redis or similar; per-process counters do not hold across instances
 *
 * Two limitations that matter the moment this runs on more than one node:
 *   - The write lock is per-process, so concurrent writes from separate instances can
 *     still race. A database transaction removes the problem entirely.
 *   - Lockout counters are per-process, so an attacker hitting N instances effectively
 *     gets N times the allowance. Move `attempts` to shared storage first.
 *
 * Products, orders, coupons and social links have already moved — to Postgres via
 * Supabase, not to this store. See "Database (Supabase)" in README.md. This file only
 * ever held admin credentials, sessions and login/reset throttling, and that was a
 * deliberate scope decision made when that migration happened, not an oversight.
 */
