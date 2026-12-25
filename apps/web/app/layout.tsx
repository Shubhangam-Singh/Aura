import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { IDENTITY } from '@aura/shared';
import './globals.css';

export const metadata: Metadata = { title: IDENTITY.name, description: 'The event-only dating app.' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
