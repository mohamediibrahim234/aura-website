import localFont from 'next/font/local';

// Self-hosted rather than next/font/google: removes a third-party request at runtime,
// removes a network dependency from the build, and keeps LCP off gstatic.
export const display = localFont({
  src: [
    { path: '../fonts/SpaceGrotesk-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/SpaceGrotesk-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/SpaceGrotesk-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/SpaceGrotesk-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-display',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

export const body = localFont({
  src: [
    { path: '../fonts/Inter-300.woff2', weight: '300', style: 'normal' },
    { path: '../fonts/Inter-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/Inter-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/Inter-600.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-body',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

// Neither Space Grotesk nor Inter covers Arabic.
export const arabic = localFont({
  src: [
    { path: '../fonts/PlexArabic-300.woff2', weight: '300', style: 'normal' },
    { path: '../fonts/PlexArabic-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/PlexArabic-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/PlexArabic-600.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-arabic',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});
