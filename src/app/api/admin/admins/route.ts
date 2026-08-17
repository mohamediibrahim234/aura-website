import { NextResponse } from 'next/server';
import {
  createAdmin,
  currentAdmin,
  deleteAdmin,
  findAdminByEmail,
  listAdmins,
  normaliseEmail,
  passwordProblem,
  verifyPassword,
} from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Who currently has admin access. Emails and dates only — never hashes. */
export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const admins = await listAdmins();
  return NextResponse.json({ admins, currentId: admin.id });
}

/**
 * Create an additional admin. Leaves the caller's own account and session untouched.
 *
 * Requires the caller's current password: without it, an unattended unlocked laptop is
 * enough to plant a permanent second way in.
 */
export async function POST(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  let body: { email?: string; password?: string; currentPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const currentPassword = body.currentPassword ?? '';
  if (!currentPassword) {
    return NextResponse.json({ error: 'Your current password is required.' }, { status: 400 });
  }

  const me = await findAdminByEmail(admin.email);
  if (!me || !(await verifyPassword(currentPassword, me.passwordHash))) {
    return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
  }

  const email = (body.email ?? '').trim();
  const password = body.password ?? '';

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: 'That email address is not valid.' }, { status: 400 });
  }
  if (normaliseEmail(email) === admin.email) {
    return NextResponse.json(
      { error: 'That is your own account. Use Account settings to change it.' },
      { status: 400 }
    );
  }

  const problem = passwordProblem(password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    const created = await createAdmin(email, password);
    return NextResponse.json({ ok: true, admin: created });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not create the account.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

const DELETE_REASON = {
  'not-found': 'That account no longer exists.',
  self: 'You cannot remove the account you are signed in as.',
  last: 'This is the only admin account. Add another before removing this one.',
};

/**
 * Remove another admin. Guarded server-side, so hiding the button in the UI is a
 * convenience rather than the protection.
 */
export async function DELETE(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  let body: { id?: string; currentPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const currentPassword = body.currentPassword ?? '';
  if (!currentPassword) {
    return NextResponse.json({ error: 'Your current password is required.' }, { status: 400 });
  }

  const me = await findAdminByEmail(admin.email);
  if (!me || !(await verifyPassword(currentPassword, me.passwordHash))) {
    return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
  }

  const id = (body.id ?? '').trim();
  if (!id) return NextResponse.json({ error: 'No account selected.' }, { status: 400 });

  const result = await deleteAdmin(id, admin.id);
  if (!result.ok) {
    return NextResponse.json(
      { error: DELETE_REASON[result.reason] },
      { status: result.reason === 'not-found' ? 404 : 409 }
    );
  }

  return NextResponse.json({ ok: true, email: result.email });
}
