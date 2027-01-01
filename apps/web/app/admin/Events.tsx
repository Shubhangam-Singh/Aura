'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useFeedback } from '../../lib/feedback';
import { opensAt } from '../../lib/logic';
import { rpc } from '../../lib/supabase';
import { Empty, Icon, Loading, Problem } from '../../lib/ui';
import { useLoad } from '../../lib/useLoad';

type Event = {
  id: string; name: string; venue_label: string; starts_at: string; ends_at: string; status: string; capacity: number;
  join_mode: string; allowed_email_domain: string | null; max_session_minutes: number; live_count: number; host_emails: string[];
};

const PILOT_DOMAIN = process.env.NEXT_PUBLIC_PILOT_EMAIL_DOMAIN ?? '';

const STATUS: Record<string, string> = { live: 'Live now', draft: 'Not live yet', ended: 'Ended' };
const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

/** datetime-local wants local time without a zone. */
const local = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function Events() {
  const events = useLoad(() => rpc<Event[]>('admin_list_events'));
  const [editing, setEditing] = useState<Event | 'new' | null>(null);
  const [error, setError] = useState('');
  const { said, ask } = useFeedback();
  const [host, setHost] = useState<Record<string, string>>({});
  const [metrics, setMetrics] = useState<{ id: string; data: Record<string, unknown> } | null>(null);

  async function run(action: () => Promise<unknown>, done?: string): Promise<boolean> {
    setError('');
    try {
      await action();
      if (done) said(done);
      events.reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }

  if (editing) {
    return <Form event={editing === 'new' ? null : editing} onDone={(saved) => { setEditing(null); if (saved) said('Event saved'); events.reload(); }} />;
  }
  return (
    <>
      <p><button onClick={() => setEditing('new')}><Icon name="plus" size={20} />New event</button></p>
      {(error || events.error) && <Problem>{error || events.error}</Problem>}
      {!events.data && !events.error && <Loading>Loading events…</Loading>}
      {events.data?.length === 0 && <Empty icon="calendar" title="No events yet"><p className="muted">Make one, add a host, and set it live on the night.</p></Empty>}
      {events.data?.map((e) => (
        <div key={e.id} className="card">
          <div className="between">
            <h2>{e.name}</h2>
            <span className="pill">{STATUS[e.status] ?? e.status}</span>
          </div>
          <p className="muted">
            {e.venue_label}<br />
            {when(e.starts_at)} to {when(e.ends_at)}<br />
            {e.live_count} of {e.capacity} in the room · {e.join_mode === 'poster' ? 'printed poster' : 'code on the host screen'} · {e.allowed_email_domain ? `only @${e.allowed_email_domain}` : 'any email'}
          </p>
          {e.status === 'draft' && <p>Nobody can join yet. Press Edit and set the status to Live.</p>}
          {e.status === 'live' && opensAt(e.starts_at) && <p>People can join from {when(opensAt(e.starts_at)!)}.</p>}
          <div className="row">
            <Link className="button small" href={`/host/${e.id}`}>Code screen</Link>
            <button className="secondary small" onClick={() => setEditing(e)}>Edit</button>
            <button className="secondary small" aria-expanded={metrics?.id === e.id} onClick={() => metrics?.id === e.id ? setMetrics(null)
              : void run(async () => setMetrics({ id: e.id, data: await rpc('admin_event_metrics', { p_event_id: e.id }) }))}>
              Totals
            </button>
            {e.status !== 'ended' && (
              <button className="danger small" onClick={() => ask({ title: `End ${e.name}?`, body: 'Everyone leaves the room now.', action: 'End the event', run: () => void run(() => rpc('admin_end_event', { p_event_id: e.id }), 'Event ended') })}>
                End now
              </button>
            )}
          </div>
          {metrics?.id === e.id && <Totals data={metrics.data} />}
          <details>
            <summary>Hosts ({e.host_emails.length})</summary>
          {!e.host_emails.length && <p className="muted">Nobody yet. A host can open the code screen, and sees no names.</p>}
          {e.host_emails.map((h) => (
            <p key={h} className="row">{h}
              <button className="secondary small" aria-label={`Remove host ${h}`} onClick={() => ask({ title: 'Remove this host?', body: `${h} can no longer open the code screen.`, action: 'Remove', run: () => void run(() => rpc('admin_remove_host', { p_event_id: e.id, p_email: h }), 'Host removed') })}>Remove</button>
            </p>
          ))}
          <form className="row" onSubmit={(x) => { x.preventDefault(); void run(() => rpc('admin_assign_host', { p_event_id: e.id, p_email: host[e.id] }), 'Host added').then((ok) => ok && setHost({ ...host, [e.id]: '' })); }}>
            <label className="grow" style={{ margin: 0 }}>
              Add a host by email
              <input type="email" required value={host[e.id] ?? ''} onChange={(x) => setHost({ ...host, [e.id]: x.target.value })} />
            </label>
            <button className="secondary" style={{ alignSelf: 'end' }}>Add host</button>
          </form>
          </details>
        </div>
      ))}
    </>
  );
}

const TOTALS: Record<string, string> = {
  joined: 'People who joined', peak_in_room: 'Most at one time', registered_and_approved_before_start: 'Approved before the start',
  open_share: 'Were Open', quiet_share: 'Were Quiet', aura_only_share: 'Showed only their aura', received_a_compliment_share: 'Received a compliment',
  compliments_accepted: 'Compliments accepted', left_within_10_min_share: 'Left within 10 minutes', reports_per_100: 'Reports per 100 people', blocks_per_100: 'Blocks per 100 people',
};
function Totals({ data }: { data: Record<string, unknown> }) {
  const show = (key: string, v: unknown) => (v === null || v === undefined ? 'No data' : key.endsWith('_share') ? `${Math.round(Number(v) * 100)}%` : String(v));
  const groups = Object.entries((data.by_gender ?? {}) as Record<string, { n: number; quick_leave_share: number; quiet_share: number }>);
  return (
    <>
      <dl className="facts">
        {Object.entries(TOTALS).map(([key, text]) => <div key={key}><dt>{text}</dt><dd>{show(key, data[key])}</dd></div>)}
        {groups.map(([g, v]) => (
          <div key={g}><dt>{g.replace('_', ' ')} ({v.n})</dt><dd>{Math.round(v.quick_leave_share * 100)}% left early, {Math.round(v.quiet_share * 100)}% Quiet</dd></div>
        ))}
      </dl>
      {!groups.length && <p className="muted small" style={{ marginTop: 8 }}>Totals by gender appear only when every group has at least 10 people.</p>}
    </>
  );
}

function Form({ event, onDone }: { event: Event | null; onDone: (saved: boolean) => void }) {
  const soon = new Date().toISOString();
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

  const { ask } = useFeedback();
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (event?.status === 'live' && (f.status !== 'live' || new Date(f.ends_at) <= new Date())) {
      return ask({ title: `Close the room of ${event.name}?`, body: 'It is live. Everyone in it leaves now.', action: 'Close the room', run: () => void save() });
    }
    void save();
  }
  async function save() {
    setError('');
    try {
      await rpc('admin_save_event', {
        p_id: event?.id ?? null, p_name: f.name, p_venue_label: f.venue_label,
        p_starts_at: new Date(f.starts_at).toISOString(), p_ends_at: new Date(f.ends_at).toISOString(),
        p_status: f.status, p_capacity: Number(f.capacity), p_join_mode: f.join_mode,
        p_allowed_email_domain: f.domain, p_max_session_minutes: Number(f.max),
      });
      onDone(true);
    } catch (x) {
      setError((x as Error).message);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>{event ? 'Edit event' : 'New event'}</h2>
      <div className="fields">
      <label>Name<input required maxLength={80} {...field('name')} /></label>
      <label>Venue<input required maxLength={80} {...field('venue_label')} /></label>
      <label>Starts<input type="datetime-local" required {...field('starts_at')} /></label>
      <label>Ends<input type="datetime-local" required {...field('ends_at')} /></label>
      <label>Status<select {...field('status')}><option value="draft">Not live yet</option><option value="live">Live: people can join</option><option value="ended">Ended</option></select></label>
      <label>Capacity<input type="number" min={1} max={5000} {...field('capacity')} /></label>
      <label>Code<select {...field('join_mode')}><option value="rotating">Rotating</option><option value="poster">Printed poster</option></select></label>
      <label>Only this email domain<input placeholder="For example gmail.com" {...field('domain')} /></label>
      <label>Longest stay in minutes<input type="number" min={15} max={1440} {...field('max')} /></label>
      </div>
      {error && <Problem>{error}</Problem>}
      <div className="row">
        <button>Save</button>
        <button type="button" className="secondary" onClick={() => onDone(false)}>Cancel</button>
      </div>
    </form>
  );
}
