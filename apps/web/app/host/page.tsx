'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SignedIn, signOut } from '../../lib/SignIn';
import { rpc } from '../../lib/supabase';

type HostEvent = { id: string; name: string; venue_label: string; status: string; starts_at: string; ends_at: string };

export default function Host() {
  return (
    <main>
      <h1>Host</h1>
      <SignedIn>{() => <Events />}</SignedIn>
    </main>
  );
}

function Events() {
  const [events, setEvents] = useState<HostEvent[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    rpc<HostEvent[]>('host_list_events').then(setEvents, (e: Error) => setError(e.message));
  }, []);
  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      {!events && !error && <p>Loading your events…</p>}
      {events?.length === 0 && <p>You are not hosting any event. Ask an admin to add you.</p>}
      {events?.map((e) => (
        <div key={e.id} className="card">
          <h2>{e.name}</h2>
          <p className="muted">{e.venue_label} · {e.status} · {new Date(e.starts_at).toLocaleString()}</p>
          <Link href={`/host/${e.id}`}>Open the code screen</Link>
        </div>
      ))}
      <button className="secondary" onClick={() => void signOut()}>Sign out</button>
    </>
  );
}
