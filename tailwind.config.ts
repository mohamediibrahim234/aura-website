import path from 'path';
import type { Config } from 'tailwindcss';

const config: Config = {
  // Anchored to this file, not process.cwd(), so the globs resolve no matter
  // which directory the dev server is launched from.
  content: [path.join(__dirname, 'src/**/*.{ts,tsx}')],
  theme: {
    extend: {
      colors: {
        // Near-black, never pure #000 — pure black kills the shadow falloff in the cutouts
        ink: {
          DEFAULT: '#0B0B0C',
          800: '#111113',
          700: '#17171A',
          600: '#1F1F23',
          500: '#2A2A2F',
        },
        bone: {
          DEFAULT: '#E9E5DD',
          dim: '#A8A49C',
          faint: '#6B6862',
        },
        // Single restrained warm brass accent
        brass: {
          DEFAULT: '#C2A15C',
          bright: '#E0C286',
          deep: '#8E7338',
        },
        // Deliberate light card surface for the shop/product/cart flow only
        paper: {
          DEFAULT: '#EFEDE8',
          dim: '#DFDBD3',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Space Grotesk', 'sans-serif'],
        body: ['var(--font-body)', 'Inter', 'sans-serif'],
      },
      letterSpacing: {
        tightest: '-0.055em',
        tighter: '-0.035em',
        wide2: '0.18em',
        wide3: '0.32em',
      },
      lineHeight: {
        crush: '0.82',
        tight2: '0.92',
      },
      transitionTimingFunction: {
        expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
        power3: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
      },
      screens: {
        xs: '400px',
      },
    },
  },
  plugins: [],
};

export default config;
