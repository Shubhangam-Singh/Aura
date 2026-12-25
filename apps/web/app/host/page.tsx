'use client';
import Link from 'next/link';
import { SignedIn, signOut } from '../../lib/SignIn';
import { rpc } from '../../lib/supabase';
import { Brand, Empty, Loading, Problem } from '../../lib/ui';
import { useLoad } from '../../lib/useLoad';

type HostEvent = { id: string; name: string; venue_label: string; status: string; starts_at: string; ends_at: string };
const STATUS: Record<string, string> = { live: 'Live now', draft: 'Not live yet', ended: 'Ended' };

export default function Host() {
  return (
    <main className="narrow">
      <Brand />
      <h1>Your events</h1>
      <SignedIn>{() => <Events />}</SignedIn>
    </main>
  );
}

function Events() {
  const events = useLoad(() => rpc<HostEvent[]>('host_list_events'));
  return (
    <>
      {events.error && <><Problem>{events.error}</Problem><p><button className="secondary" onClick={events.reload}>Try again</button></p></>}
      {!events.data && !events.error && <Loading>Loading your events…</Loading>}
      {events.data?.length === 0 && <Empty icon="calendar" title="No events yet"><p className="muted">Ask a moderator to add you as a host.</p></Empty>}
      {events.data?.map((e) => (
        <div key={e.id} className="card">
          <h2>{e.name}</h2>
          <p className="muted">{e.venue_label}<br />{new Date(e.starts_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {STATUS[e.status] ?? e.status}</p>
          <Link className="button" href={`/host/${e.id}`}>Open the code screen</Link>
        </div>
      ))}
      <p style={{ marginTop: 24 }}><button className="secondary small" onClick={() => void signOut()}>Sign out</button></p>
    </>
  );
}
