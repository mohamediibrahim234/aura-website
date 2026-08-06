import { NextResponse, type NextRequest } from 'next/server';
import { defaultLocale, locales } from '@/lib/i18n';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const hasLocale = locales.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (hasLocale) return NextResponse.next();

  const accept = req.headers.get('accept-language') ?? '';
  const preferred = accept.toLowerCase().startsWith('ar') ? 'ar' : defaultLocale;

  const url = req.nextUrl.clone();
  url.pathname = `/${preferred}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip api, Next internals, and anything with a file extension. Matching on the
  // extension rather than a folder allowlist means newly created upload directories
  // are served correctly instead of being redirected into a locale.
  matcher: ['/((?!api|_next|.*\\.[a-zA-Z0-9]+$).*)'],
};
