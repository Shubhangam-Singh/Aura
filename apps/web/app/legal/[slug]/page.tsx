import { notFound } from 'next/navigation';
import Link from 'next/link';
import { LEGAL_DOCS, LEGAL_DRAFT_NOTICE } from '@aura/shared';

export const generateStaticParams = () => LEGAL_DOCS.map((d) => ({ slug: d.slug }));

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = LEGAL_DOCS.find((d) => d.slug === slug);
  if (!doc) notFound();
  return (
    <main>
      <p><Link href="/">Home</Link></p>
      <h1>{doc.title}</h1>
      <p className="card"><strong>{LEGAL_DRAFT_NOTICE}</strong></p>
      {doc.sections.map((s) => (
        <section key={s.heading}>
          <h2>{s.heading}</h2>
          {s.body.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}
    </main>
  );
}
