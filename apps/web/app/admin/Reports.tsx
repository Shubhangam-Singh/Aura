'use client';
import { useState } from 'react';
import { REPORT_REASONS } from '@aura/shared';
import { mediaUrls, rpc } from '../../lib/supabase';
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
  if (queue.error) return <p role="alert" className="error">{queue.error}</p>;
  if (!queue.data) return <p>Loading reports…</p>;
  if (open) {
    return <Report row={open} onBack={() => { setOpen(null); queue.reload(); onChange(); }} />;
  }
  if (!queue.data.length) return <p>No open reports.</p>;
  return (
    <table>
      <thead><tr><th>Priority</th><th>Reason</th><th>About</th><th>Right now</th><th>Reporters</th><th>Received</th><th /></tr></thead>
      <tbody>
        {queue.data.map((r) => (
          <tr key={r.id}>
            <td className={r.priority === 'urgent' ? 'error' : ''}>{r.priority === 'urgent' ? 'URGENT' : 'Normal'}</td>
            <td>{label(r.reason)}</td>
            <td>{r.reported_name ?? 'Deleted account'}</td>
            <td className={r.reported_status === 'active' ? 'error' : ''}>
              {r.reported_status === 'active' ? 'Still visible' : r.reported_status ? 'Hidden' : 'Deleted'}
            </td>
            <td>{r.open_reporters}</td>
            <td>{new Date(r.created_at).toLocaleString()} ({Math.max(0, Math.round((Date.now() - Date.parse(r.created_at)) / 60_000))} min ago)</td>
            <td><button className="secondary" onClick={() => setOpen(r)}>Review</button></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Report({ row, onBack }: { row: Row; onBack: () => void }) {
  const detail = useLoad(() => rpc<Detail>('admin_report_detail', { p_id: row.id }), row.id);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [unfounded, setUnfounded] = useState(false);
  const d = detail.data;
  const kept = d?.evidence?.profile?.photo_paths ?? [];
  const photos = useLoad(() => mediaUrls(kept), kept.join());

  async function resolve() {
    try {
      await rpc('admin_resolve_report', { p_id: row.id, p_reason: note, p_unfounded: unfounded });
      onBack();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <button className="secondary" onClick={onBack}>Back to the queue</button>
      {detail.error && <p role="alert" className="error">{detail.error}</p>}
      {d && (
        <div className="card">
          <h2>{label(d.reason)} {d.priority === 'urgent' && <span className="error">· urgent</span>}</h2>
          <p className="muted">Reported from a {d.context_type}. {new Date(d.created_at).toLocaleString()}</p>
          {d.details && <p>“{d.details}”</p>}
          {/* What they wrote later. The first text has a limit, these copies do not. */}
          {[...(d.evidence?.earlier ?? []), ...(d.evidence ? [d.evidence] : [])].filter((e) => e.details && !d.details.includes(e.details))
            .map((e, i) => <p key={i}>“{e.details}”</p>)}
          {d.evidence ? (
            <>
              <h3>Snapshot at the time of the latest report</h3>
              {d.evidence.earlier?.map((e, i) => (
                <p key={i} className="muted">Earlier: {e.profile?.first_name}: {e.profile?.bio || 'no bio'}</p>
              ))}
              <p>{d.evidence.profile?.first_name}: {d.evidence.profile?.bio || 'no bio'}</p>
              <div className="photos">
                {kept.map((p) => (
                  <figure key={p}><img src={photos.data?.[p]} alt="Photo at the time of the report" /></figure>
                ))}
              </div>
              {[
                // Messages from earlier copies too, so nothing stored is out of the moderator's sight.
                ...new Map(
                  [...(d.evidence.earlier ?? []), d.evidence]
                    .flatMap((e) => [...(e.compliments ?? []), ...(e.messages ?? [])])
                    .map((m) => [`${m.at}|${m.from_reported}|${m.body ?? m.text}`, m]),
                ).values(),
              ].map((m, i) => (
                <p key={i}>
                  <strong>{m.from_reported ? 'Reported person' : 'Reporter'}:</strong> {m.body ?? m.text}
                </p>
              ))}
            </>
          ) : (
            <p className="muted">The evidence has expired.</p>
          )}
          <label>
            What you decided
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </label>
          <label className="row">
            <input type="checkbox" style={{ width: 24, minHeight: 24 }} checked={unfounded} onChange={(e) => setUnfounded(e.target.checked)} />
            Unfounded: this reporter’s reports about this person will no longer hide them
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          <button onClick={() => void resolve()}>Mark reviewed</button>
        </div>
      )}
      <UserPanel userId={row.reported_id} reportId={row.id} />
    </>
  );
}

type Flag = { id: string; sender_id: string; sender_name: string; body: string; created_at: string };

export function Flagged({ onChange }: { onChange: () => void }) {
  const list = useLoad(() => rpc<Flag[]>('admin_flagged_messages'));
  const [user, setUser] = useState<string | null>(null);
  if (list.error) return <p role="alert" className="error">{list.error}</p>;
  if (!list.data) return <p>Loading…</p>;
  return (
    <>
      {!list.data.length && <p>Nothing flagged.</p>}
      {list.data.map((m) => (
        <div key={m.id} className="card">
          <p><strong>{m.sender_name}</strong>: {m.body}</p>
          <div className="row">
            <button className="secondary" onClick={() => void rpc('admin_clear_flag', { p_message_id: m.id }).then(() => { list.reload(); onChange(); })}>
              It is fine
            </button>
            <button className="secondary" onClick={() => setUser(m.sender_id)}>Look at this person</button>
          </div>
        </div>
      ))}
      {user && <UserPanel key={user} userId={user} />}
    </>
  );
}
