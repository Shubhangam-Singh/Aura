'use client';
import { useState } from 'react';
import { REPORT_REASONS } from '@aura/shared';
import { rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { UserPanel } from './UserPanel';

type Row = { id: string; reported_id: string; reported_name: string | null; reason: string; priority: string; created_at: string; open_reporters: number };
type Line = { from_reported: boolean; body?: string; text?: string; at: string };
type Detail = Row & {
  details: string;
  status: string;
  context_type: string;
  evidence: { profile?: { first_name: string; bio: string }; messages?: Line[]; compliments?: Line[] } | null;
};

const label = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;

export function Reports({ onChange }: { onChange: () => void }) {
  const queue = useLoad(() => rpc<Row[]>('admin_report_queue'));
  const [open, setOpen] = useState<Row | null>(null);
  if (queue.error) return <p role="alert" className="error">{queue.error}</p>;
  if (!queue.data) return <p>Loading reports…</p>;
  if (open) {
    return <Report row={open} onBack={() => { setOpen(null); queue.reload(); onChange(); }} />;
  }
  if (!queue.data.length) return <p>No open reports.</p>;
  return (
    <table>
      <thead><tr><th>Priority</th><th>Reason</th><th>About</th><th>Reporters</th><th>Received</th><th /></tr></thead>
      <tbody>
        {queue.data.map((r) => (
          <tr key={r.id}>
            <td className={r.priority === 'urgent' ? 'error' : ''}>{r.priority === 'urgent' ? 'URGENT' : 'Normal'}</td>
            <td>{label(r.reason)}</td>
            <td>{r.reported_name ?? 'Deleted account'}</td>
            <td>{r.open_reporters}</td>
            <td>{new Date(r.created_at).toLocaleString()}</td>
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
  const d = detail.data;

  async function resolve() {
    try {
      await rpc('admin_resolve_report', { p_id: row.id, p_reason: note });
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
          {d.evidence ? (
            <>
              <h3>Snapshot at the time of the report</h3>
              <p>{d.evidence.profile?.first_name}: {d.evidence.profile?.bio || 'no bio'}</p>
              {[...(d.evidence.compliments ?? []), ...(d.evidence.messages ?? [])].map((m, i) => (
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
