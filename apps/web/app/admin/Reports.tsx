'use client';
import { useState } from 'react';
import { REPORT_REASONS } from '@aura/shared';
import { useFeedback } from '../../lib/feedback';
import { waited } from '../../lib/logic';
import { mediaUrls, rpc } from '../../lib/supabase';
import { Empty, Icon, Loading, Problem } from '../../lib/ui';
import { useEvery, useLoad } from '../../lib/useLoad';
import { UserPanel } from './UserPanel';

type Row = { id: string; reported_id: string; reported_name: string | null; reason: string; priority: string; created_at: string; open_reporters: number; reported_status: string | null };
type Line = { from_reported: boolean; body?: string; text?: string; at: string };
type Snapshot = { details?: string; profile?: { first_name: string; bio: string; photo_paths?: string[] }; messages?: Line[]; compliments?: Line[] };
type Detail = Row & {
  details: string;
  status: string;
  context_type: string;
  evidence: (Snapshot & { earlier?: Snapshot[] }) | null;
};

const label = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;

export function Reports({ onChange }: { onChange: () => void }) {
  const queue = useLoad(() => rpc<Row[]>('admin_report_queue'));
  useEvery(20_000, queue.reload);
  const [open, setOpen] = useState<Row | null>(null);
  if (open) return <Report row={open} onBack={() => { setOpen(null); queue.reload(); onChange(); }} />;
  if (queue.error) return <><Problem>{queue.error}</Problem><button className="secondary" onClick={queue.reload}>Try again</button></>;
  if (!queue.data) return <Loading>Loading reports…</Loading>;
  if (!queue.data.length) return <Empty icon="shield" title="No open reports"><p className="muted">New ones appear here by themselves.</p></Empty>;
  return (
    <div role="list" aria-label="Open reports">
      {queue.data.map((r) => (
        <div key={r.id} role="listitem" className={`item ${r.priority === 'urgent' ? 'urgent' : ''}`}>
          <div>
            <p className="row">
              {r.priority === 'urgent' && <span className="pill hot"><Icon name="alert" size={16} />URGENT</span>}
              <strong>{label(r.reason)}</strong>
              <span>about {r.reported_name ?? 'a deleted account'}</span>
            </p>
            <p className="muted small">
              Waiting {waited(r.created_at)} · {r.open_reporters} {r.open_reporters === 1 ? 'person' : 'people'} reported them ·{' '}
              {r.reported_status === 'active' ? <span className="error">still visible</span> : r.reported_status ? 'hidden now' : 'account deleted'}
            </p>
          </div>
          <button className={r.priority === 'urgent' ? '' : 'secondary'} aria-label={`Review: ${label(r.reason)}, ${r.reported_name ?? 'deleted account'}`} onClick={() => setOpen(r)}>Review</button>
        </div>
      ))}
    </div>
  );
}

function Report({ row, onBack }: { row: Row; onBack: () => void }) {
  const detail = useLoad(() => rpc<Detail>('admin_report_detail', { p_id: row.id }), row.id);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [unfounded, setUnfounded] = useState(false);
  const { said } = useFeedback();
  const d = detail.data;
  const kept = d?.evidence?.profile?.photo_paths ?? [];
  const photos = useLoad(() => mediaUrls(kept), kept.join());

  async function resolve() {
    try {
      await rpc('admin_resolve_report', { p_id: row.id, p_reason: note, p_unfounded: unfounded });
      said('Report closed');
      onBack();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const copies = d?.evidence ? [...(d.evidence.earlier ?? []), d.evidence] : [];
  // Messages from earlier copies too, so nothing stored is out of the moderator's sight.
  const lines = [...new Map(copies.flatMap((e) => [...(e.compliments ?? []), ...(e.messages ?? [])]).map((m) => [`${m.at}|${m.from_reported}|${m.body ?? m.text}`, m])).values()]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  return (
    <>
      <p><button className="secondary small" onClick={onBack}><Icon name="back" size={20} />Back to the queue</button></p>
      {detail.error && <Problem>{detail.error}</Problem>}
      {!d && !detail.error && <Loading>Opening the report…</Loading>}
      <div className="sides">
      {d && (
        <div className="card">
          <h2 className="row">{d.priority === 'urgent' && <span className="pill hot"><Icon name="alert" size={16} />URGENT</span>}{label(d.reason)}</h2>
          <p className="muted small">From a {d.context_type}, {new Date(d.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
          <h3>What they wrote</h3>
          {d.details ? <p>“{d.details}”</p> : <p className="muted">Nothing.</p>}
          {/* The first text has a limit, these later copies do not. */}
          {copies.filter((e) => e.details && !d.details.includes(e.details)).map((e, i) => <p key={i}>“{e.details}”</p>)}
          {d.evidence ? (
            <>
              <h3>The profile when it was reported</h3>
              {copies.map((e) => `${e.profile?.first_name}: ${e.profile?.bio || 'no bio'}`).filter((t, i, all) => all.indexOf(t) === i).map((t) => <p key={t}>{t}</p>)}
              {photos.error && <Problem>{photos.error}</Problem>}
              <div className="photos">
                {kept.map((p) => <figure key={p}><img src={photos.data?.[p]} alt="Photo at the time of the report" /></figure>)}
              </div>
              <h3>What was said</h3>
              {!lines.length && <p className="muted">They had not talked.</p>}
              <div className="lines">
                {lines.map((m, i) => (
                  <p key={i} className={m.from_reported ? 'them' : ''}><strong>{m.from_reported ? 'Reported person' : 'Reporter'}:</strong> {m.body ?? m.text}</p>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">The evidence has expired.</p>
          )}
        </div>
      )}
      <div>
      <UserPanel userId={row.reported_id} reportId={row.id} />
      {d && (
        <div className="card">
          <h2>Close this report</h2>
          <p className="muted">Decide about the account first, then close the report.</p>
          <label>
            What you decided
            <input value={note} onChange={(e) => { setNote(e.target.value); setError(''); }} maxLength={500} />
          </label>
          <label className="tick">
            <input type="checkbox" checked={unfounded} onChange={(e) => setUnfounded(e.target.checked)} />
            This report is unfounded. Later reports by the same reporter will not hide {row.reported_name ?? 'this account'}.
          </label>
          {error && <Problem>{error}</Problem>}
          <button onClick={() => void resolve()}>Mark reviewed</button>
        </div>
      )}
      </div>
      </div>
    </>
  );
}

type Flag = { id: string; sender_id: string; sender_name: string; body: string; created_at: string };

export function Flagged({ onChange }: { onChange: () => void }) {
  const list = useLoad(() => rpc<Flag[]>('admin_flagged_messages'));
  const [user, setUser] = useState<string | null>(null);
  const { said } = useFeedback();
  const [error, setError] = useState('');
  if (list.error) return <><Problem>{list.error}</Problem><button className="secondary" onClick={list.reload}>Try again</button></>;
  if (!list.data) return <Loading />;

  async function clear(id: string) {
    setError('');
    try {
      await rpc('admin_clear_flag', { p_message_id: id });
      said('Flag removed');
    } catch (e) {
      setError((e as Error).message);
    }
    list.reload();
    onChange();
  }
  return (
    <>
      {error && <Problem>{error}</Problem>}
      {!list.data.length && <Empty icon="check" title="Nothing flagged"><p className="muted">Messages caught by the word filter appear here.</p></Empty>}
      {list.data.map((m) => (
        <div key={m.id} className="card">
          <p className="muted small">{m.sender_name} · {waited(m.created_at)} ago</p>
          <p>“{m.body}”</p>
          <div className="row">
            <button className="secondary small" onClick={() => void clear(m.id)}>It is fine</button>
            <button className="secondary small" onClick={() => setUser(m.sender_id)}>Look at {m.sender_name}</button>
          </div>
          {user === m.sender_id && <div style={{ marginTop: 16 }}><UserPanel userId={m.sender_id} /></div>}
        </div>
      ))}
    </>
  );
}
