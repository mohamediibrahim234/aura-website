import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/server/auth';
import { adminClient } from '@/lib/supabase/server';
import type { SocialLink } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const admin = await currentAdmin();
  return admin ? null : NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}

/** Footer (every page, via the root layout) and the Contact page both read social links
 *  as ISR-cached Server Components. Route PATTERN, not a resolved path — see the
 *  matching note in admin/products/route.ts for why `/[locale]` and not `/en` + `/ar`. */
function revalidateStorefront() {
  revalidatePath('/[locale]', 'layout');
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { data, error } = await adminClient()
    .from('social_links')
    .select('*')
    .order('sort_order');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ socials: data ?? [] as SocialLink[] });
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const s: SocialLink = await req.json();
  if (!s.label?.trim() || !s.url?.trim()) {
    return NextResponse.json({ error: 'Label and URL are required.' }, { status: 400 });
  }

  const db = adminClient();
  if (s.id) {
    const { data, error } = await db
      .from('social_links')
      .update({ label: s.label, url: s.url, icon: s.icon })
      .eq('id', s.id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidateStorefront();
    return NextResponse.json({ social: data });
  }

  const { count } = await db.from('social_links').select('id', { count: 'exact', head: true });
  const { data, error } = await db
    .from('social_links')
    .insert({ label: s.label, url: s.url, icon: s.icon, sort_order: count ?? 0 })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidateStorefront();
  return NextResponse.json({ social: data });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await req.json().catch(() => ({ id: null }));
  if (!id) return NextResponse.json({ error: 'No link selected.' }, { status: 400 });

  const { error } = await adminClient().from('social_links').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidateStorefront();
  return NextResponse.json({ ok: true });
}
