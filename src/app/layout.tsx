import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://aura.example'),
  title: {
    default: 'AURA — Feel the Aura',
    template: '%s — AURA',
  },
  description:
    'AURA is a small streetwear label from Egypt making heavyweight hoodies and t-shirts in short, unrepeated runs.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
