import Link from 'next/link';
import { IDENTITY } from '@aura/shared';

export default function NotFound() {
  return (
    <main className="narrow">
      <h1>This page does not exist</h1>
      <p>The link may be old, or mistyped.</p>
      <p><Link href="/">Go to the {IDENTITY.name} home page</Link></p>
    </main>
  );
}
