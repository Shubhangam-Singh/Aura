'use client';
import { useState } from 'react';
import Link from 'next/link';
import { rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';

type Event = {
  id: string; name: string; venue_label: string; starts_at: string; ends_at: string; status: string; capacity: number;
  join_mode: string; allowed_email_domain: string | null; max_session_minutes: number; live_count: number; host_emails: string[];
};

const PILOT_DOMAIN = process.env.NEXT_PUBLIC_PILOT_EMAIL_DOMAIN ?? '';

/** datetime-local wants local time without a zone. */
const local = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function Events() {
  const events = useLoad(() => rpc<Event[]>('admin_list_events'));
  const [editing, setEditing] = useState<Event | 'new' | null>(null);
  const [error, setError] = useState('');
  const [host, setHost] = useState<Record<string, string>>({});
  const [metrics, setMetrics] = useState<{ id: string; data: unknown } | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      events.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (editing) return <Form event={editing === 'new' ? null : editing} onDone={() => { setEditing(null); events.reload(); }} />;
  return (
    <>
      <button onClick={() => setEditing('new')}>New event</button>
      {(error || events.error) && <p role="alert" className="error">{error || events.error}</p>}
      {!events.data && !events.error && <p>Loading events…</p>}
      {events.data?.length === 0 && <p>No events yet.</p>}
      {events.data?.map((e) => (
        <div key={e.id} className="card">
          <h2>{e.name} · {e.status}</h2>
          <p className="muted">
            {e.venue_label} · {new Date(e.starts_at).toLocaleString()} to {new Date(e.ends_at).toLocaleString()} ·{' '}
            {e.live_count}/{e.capacity} in the room · {e.join_mode} code · {e.allowed_email_domain ?? 'any email'}
          </p>
          <p className="muted">Hosts: {e.host_emails.join(', ') || 'none'}</p>
          <div className="row">
            <button className="secondary" onClick={() => setEditing(e)}>Edit</button>
            <Link href={`/host/${e.id}`}>Code screen</Link>
            <button className="secondary" onClick={() => void run(async () => setMetrics({ id: e.id, data: await rpc('admin_event_metrics', { p_event_id: e.id }) }))}>
              Totals
            </button>
            {e.status !== 'ended' && (
              <button className="danger" onClick={() => window.confirm('End this event now? Everyone leaves the room.') && void run(() => rpc('admin_end_event', { p_event_id: e.id }))}>
                End now
              </button>
            )}
          </div>
          <div className="row">
            <label style={{ flex: 1 }}>
              Add a host by email
              <input type="email" value={host[e.id] ?? ''} onChange={(x) => setHost({ ...host, [e.id]: x.target.value })} />
            </label>
            <button className="secondary" onClick={() => void run(() => rpc('admin_assign_host', { p_event_id: e.id, p_email: host[e.id] }))}>Add host</button>
            <button className="secondary" onClick={() => void run(() => rpc('admin_remove_host', { p_event_id: e.id, p_email: host[e.id] }))}>Remove host</button>
          </div>
          {metrics?.id === e.id && <pre>{JSON.stringify(metrics.data, null, 2)}</pre>}
        </div>
      ))}
    </>
  );
}

function Form({ event, onDone }: { event: Event | null; onDone: () => void }) {
  const soon = new Date(Date.now() + 3600_000).toISOString();
  const later = new Date(Date.now() + 6 * 3600_000).toISOString();
  const [f, setF] = useState({
    name: event?.name ?? '',
    venue_label: event?.venue_label ?? '',
    starts_at: local(event?.starts_at ?? soon),
    ends_at: local(event?.ends_at ?? later),
    status: event?.status ?? 'draft',
    capacity: String(event?.capacity ?? 500),
    join_mode: event?.join_mode ?? 'rotating',
    domain: event ? (event.allowed_email_domain ?? '') : PILOT_DOMAIN,
    max: String(event?.max_session_minutes ?? 360),
  });
  const [error, setError] = useState('');
  const field = (key: keyof typeof f) => ({
    value: f[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [key]: e.target.value }),
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await rpc('admin_save_event', {
        p_id: event?.id ?? null, p_name: f.name, p_venue_label: f.venue_label,
        p_starts_at: new Date(f.starts_at).toISOString(), p_ends_at: new Date(f.ends_at).toISOString(),
        p_status: f.status, p_capacity: Number(f.capacity), p_join_mode: f.join_mode,
        p_allowed_email_domain: f.domain, p_max_session_minutes: Number(f.max),
      });
      onDone();
    } catch (x) {
      setError((x as Error).message);
    }
  }

  return (
    <form className="card" onSubmit={(e) => void save(e)}>
      <h2>{event ? 'Edit event' : 'New event'}</h2>
      <label>Name<input required maxLength={80} {...field('name')} /></label>
      <label>Venue<input required maxLength={80} {...field('venue_label')} /></label>
      <label>Starts<input type="datetime-local" required {...field('starts_at')} /></label>
      <label>Ends<input type="datetime-local" required {...field('ends_at')} /></label>
      <label>Status<select {...field('status')}><option>draft</option><option>live</option><option>ended</option></select></label>
      <label>Capacity<input type="number" min={1} max={5000} {...field('capacity')} /></label>
      <label>Code<select {...field('join_mode')}><option value="rotating">Rotating, on the host screen</option><option value="poster">Printed poster</option></select></label>
      <label>Only this email domain<input placeholder="college.edu" {...field('domain')} /></label>
      <label>Longest stay in minutes<input type="number" min={15} max={1440} {...field('max')} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row">
        <button>Save</button>
        <button type="button" className="secondary" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
