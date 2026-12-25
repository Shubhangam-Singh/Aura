import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { IDENTITY } from '@aura/shared';
import './globals.css';

// Served from here, so opening a page tells nobody else about it.
const body = localFont({
  src: [
    { path: '../fonts/figtree-400.woff2', weight: '400' },
    { path: '../fonts/figtree-600.woff2', weight: '600' },
  ],
  variable: '--body',
});
const display = localFont({ src: '../fonts/bricolage-700.woff2', weight: '700', variable: '--display' });

export const metadata: Metadata = {
  title: { default: IDENTITY.name, template: `%s · ${IDENTITY.name}` },
  description: 'Meet someone at tonight’s event. Scan to join the room, send one kind line, and it all ends with the night. For adults, 18 and over.',
};
export const viewport: Viewport = { themeColor: '#14110f' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
