/**
 * Create or reset an admin account.
 *
 *   node scripts/create-admin.mjs <email>              # create, generated password
 *   node scripts/create-admin.mjs <email> --password X # create with a chosen password
 *   node scripts/create-admin.mjs <email> --reset      # reset an existing account
 *
 * The password is printed once and never stored in plaintext anywhere.
 */
import { mkdir, readFile, writeFile } from 'fs/promises';
import { randomBytes } from 'crypto';
import path from 'path';
import bcrypt from 'bcryptjs';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'admin.json');
const ROUNDS = 12;

const args = process.argv.slice(2);
const email = (args[0] || '').trim().toLowerCase();
const reset = args.includes('--reset');
const pwFlag = args.indexOf('--password');
const chosen = pwFlag !== -1 ? args[pwFlag + 1] : null;

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Usage: node scripts/create-admin.mjs <email> [--password <pw>] [--reset]');
  process.exit(1);
}

function generatePassword(len = 20) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_=+';
  const bytes = randomBytes(len * 2);
  let out = '';
  for (let i = 0; out.length < len && i < bytes.length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

const password = chosen || generatePassword();

let db = { admins: [], sessions: [], attempts: [] };
try {
  db = JSON.parse(await readFile(DB_PATH, 'utf8'));
  db.admins ??= [];
  db.sessions ??= [];
  db.attempts ??= [];
} catch {
  /* first run */
}

const existing = db.admins.find((a) => a.email.toLowerCase() === email);
if (existing && !reset) {
  console.error(`An admin with ${email} already exists. Pass --reset to set a new password.`);
  process.exit(1);
}

const passwordHash = await bcrypt.hash(password, ROUNDS);
const now = new Date().toISOString();

if (existing) {
  existing.passwordHash = passwordHash;
  existing.updatedAt = now;
  // A password reset must invalidate every live session for that admin.
  db.sessions = db.sessions.filter((s) => s.adminId !== existing.id);
  db.attempts = [];
} else {
  db.admins.push({
    id: randomBytes(8).toString('hex'),
    email,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  });
}

await mkdir(DATA_DIR, { recursive: true });
await writeFile(DB_PATH, JSON.stringify(db, null, 2), { mode: 0o600 });

console.log('');
console.log(existing ? 'Password reset.' : 'Admin created.');
console.log('  email:    ' + email);
console.log('  password: ' + password);
console.log('');
console.log('Store this in a password manager now — it is not recoverable from the server.');
