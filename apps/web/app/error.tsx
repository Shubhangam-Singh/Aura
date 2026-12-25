'use client';
import { IDENTITY } from '@aura/shared';
import { Brand } from '../lib/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="narrow">
      <Brand />
      <h1>Something broke</h1>
      <p className="muted">It was not you. Try again, and if it keeps happening write to {IDENTITY.supportEmail}.</p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
