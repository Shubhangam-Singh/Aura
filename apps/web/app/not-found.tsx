import Link from 'next/link';
import { IDENTITY } from '@aura/shared';
import { Brand } from '../lib/ui';

export default function NotFound() {
  return (
    <main className="narrow">
      <Brand />
      <h1>This page does not exist</h1>
      <p className="muted">The link may be old, or mistyped.</p>
      <Link className="button" href="/">Go to the {IDENTITY.name} home page</Link>
    </main>
  );
}
