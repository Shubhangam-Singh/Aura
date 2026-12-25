'use client';
import { IDENTITY } from '@aura/shared';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="narrow">
      <h1>Something broke</h1>
      <p>Nothing you did. Try again, and if it keeps happening write to {IDENTITY.supportEmail}.</p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
