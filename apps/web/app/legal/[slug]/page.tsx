import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LEGAL_DOCS, LEGAL_DRAFT_NOTICE } from '@aura/shared';
import { Brand, Icon } from '../../../lib/ui';

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props['params']) => {
  const { slug } = await params;
  return LEGAL_DOCS.find((d) => d.slug === slug);
};

export const generateStaticParams = () => LEGAL_DOCS.map((d) => ({ slug: d.slug }));
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await find(params))?.title });

export default async function Page({ params }: Props) {
  const doc = await find(params);
  if (!doc) notFound();
  return (
    <main className="page">
      <Brand />
      <h1>{doc.title}</h1>
      <div className="notice"><Icon name="info" tint="var(--marigold)" /><p>{LEGAL_DRAFT_NOTICE}</p></div>
      {doc.sections.map((s) => (
        <section key={s.heading} style={{ marginTop: 28 }}>
          <h2>{s.heading}</h2>
          {s.body.length === 1 ? <p>{s.body[0]}</p> : <ul>{s.body.map((p) => <li key={p} style={{ marginBottom: 6 }}>{p}</li>)}</ul>}
        </section>
      ))}
    </main>
  );
}
