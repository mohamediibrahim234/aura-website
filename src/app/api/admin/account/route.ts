import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE,
  currentAdmin,
  destroyAllSessions,
  findAdminByEmail,
  hashPassword,
  normaliseEmail,
  passwordProblem,
  updateAdmin,
  verifyPassword,
} from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Who am I — used by the admin UI to show the signed-in address. */
export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.json({ email: admin.email });
}

/** Change own email and/or password. Always requires the current password. */
export async function PATCH(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  let body: { currentPassword?: string; email?: string; newPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const current = body.currentPassword ?? '';
  if (!current) {
    return NextResponse.json({ error: 'Your current password is required.' }, { status: 400 });
  }

  const record = await findAdminByEmail(admin.email);
  if (!record || !(await verifyPassword(current, record.passwordHash))) {
    return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
  }

  const nextEmail = body.email?.trim();
  const nextPassword = body.newPassword;

  if (!nextEmail && !nextPassword) {
    return NextResponse.json({ error: 'Nothing to change.' }, { status: 400 });
  }

  if (nextEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nextEmail)) {
    return NextResponse.json({ error: 'That email address is not valid.' }, { status: 400 });
  }

  if (nextPassword) {
    const problem = passwordProblem(nextPassword);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }

  try {
    const updated = await updateAdmin(admin.id, {
      email: nextEmail && normaliseEmail(nextEmail) !== admin.email ? nextEmail : undefined,
      passwordHash: nextPassword ? await hashPassword(nextPassword) : undefined,
    });

    // Changing credentials invalidates every other session, so a stolen cookie stops
    // working the moment the real owner changes their password. The caller keeps theirs.
    const token = cookies().get(SESSION_COOKIE)?.value;
    await destroyAllSessions(admin.id, token);

    return NextResponse.json({ ok: true, email: updated.email });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not update the account.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
