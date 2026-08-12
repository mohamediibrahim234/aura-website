import { NextResponse } from 'next/server';
import {
  consumeResetToken,
  hashPassword,
  passwordProblem,
  type ResetCheck,
} from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REASON: Record<Exclude<ResetCheck & { ok: false }, never>['reason'], string> = {
  invalid: 'This reset link is not valid. Request a new one.',
  expired: 'This reset link has expired. Request a new one.',
  used: 'This reset link has already been used. Request a new one.',
};

export async function POST(req: Request) {
  let body: { token?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const token = (body.token ?? '').trim();
  const password = body.password ?? '';
  if (!token) return NextResponse.json({ error: REASON.invalid }, { status: 400 });

  // Same strength rules as account creation and Account Settings.
  const problem = passwordProblem(password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  // Hash first, then redeem: the token check and the password write happen inside one
  // locked update, so two submissions of the same link cannot both succeed.
  const passwordHash = await hashPassword(password);
  const result = await consumeResetToken(token, passwordHash);

  if (!result.ok) {
    return NextResponse.json({ error: REASON[result.reason] }, { status: 400 });
  }

  return NextResponse.json({ ok: true, email: result.email });
}
