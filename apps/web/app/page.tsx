import Link from 'next/link';
import { IDENTITY, LEGAL_PAGES } from '@aura/shared';

export default function Home() {
  return (
    <main>
      <h1>{IDENTITY.name}</h1>
      <p>The dating app for tonight’s event. Join a room by scanning a code, send one kind compliment, and disappear when the night ends. For people aged 18 and over.</p>
      <ul>
        {LEGAL_PAGES.map((p) => (
          <li key={p.slug}><Link href={`/legal/${p.slug}`}>{p.title}</Link></li>
        ))}
        <li><Link href="/delete-account">Delete your account</Link></li>
      </ul>
      <p className="muted">Support: <a href={`mailto:${IDENTITY.supportEmail}`}>{IDENTITY.supportEmail}</a></p>
      <p className="muted"><Link href="/host">Event hosts</Link> · <Link href="/admin">Moderators</Link></p>
    </main>
  );
}
