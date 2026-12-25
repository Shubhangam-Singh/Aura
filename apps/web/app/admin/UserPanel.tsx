'use client';
import { useState } from 'react';
import { mediaUrls, rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';

type User = {
  id: string;
  first_name: string | null;
  bio: string;
  status: string;
  verification_status: string;
  photos: { id: string; path: string; status: string }[];
  actions: { action: string; reason: string; at: string }[];
  reports: { id: string; reason: string; status: string; at: string }[];
};
type Deleted = { deleted: true; now: { id: string; first_name: string | null; status: string }[] };

/** Status, history and reports. Birth date and preferences stay hidden unless asked for, and asking is logged. */
export function UserPanel({ userId, reportId }: { userId: string; reportId?: string }) {
  const user = useLoad(() => rpc<User | Deleted>('admin_get_user', { p_user_id: userId }), userId);
  const photos = user.data && !('deleted' in user.data) ? user.data.photos.map((p) => p.path) : [];
  const urls = useLoad(() => mediaUrls(photos), photos.join());
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [secret, setSecret] = useState<{ date_of_birth: string; gender: string } | null>(null);
  const u = user.data && !('deleted' in user.data) ? user.data : null;
  const gone = user.data && 'deleted' in user.data ? user.data : null;

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      setReason('');
      user.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const decide = (
    <>
      <label>
        Reason (needed for every action)
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row">
        {(['suspend', 'ban', 'restore'] as const).map((a) => (
          <button key={a} className={a === 'restore' ? 'secondary' : 'danger'}
            onClick={() => void run(() => rpc('admin_user_action', { p_user_id: userId, p_action: a, p_reason: reason }).then(() => setDone(`Done: ${a}.`)))}>
            {a[0]!.toUpperCase() + a.slice(1)}
          </button>
        ))}
      </div>
    </>
  );

  if (user.error) return <p role="alert" className="error">{user.error}</p>;
  if (!user.loaded) return <p className="muted">Loading…</p>;
  if (!u) {
    // The decision then follows the email address, so deleting an account is no way out, and no trap either.
    return (
      <div className="card">
        <h2>Deleted account</h2>
        <p className="muted">You can still decide. Suspend and ban apply to the address and to any account it has now. Restore undoes only what this old account caused.</p>
        {gone?.now.map((a) => <p key={a.id}>The address now belongs to <strong>{a.first_name ?? 'an unfinished account'}</strong>: {a.status.replace('_', ' ')}.</p>)}
        {decide}
        {done && <p role="status">{done}</p>}
      </div>
    );
  }
  return (
    <div className="card">
      <h2>{u.first_name ?? 'No name'} · {u.status.replace('_', ' ')}</h2>
      <p className="muted">Photo check: {u.verification_status}. {u.bio}</p>
      <div className="photos">
        {u.photos.map((p) => (
          <figure key={p.id}>
            <img src={urls.data?.[p.path]} alt="Profile" />
            <figcaption className="row">
              {p.status}
              <button className="danger" onClick={() => void run(() => rpc('admin_remove_photo', { p_photo_id: p.id, p_reason: reason }))}>Remove</button>
            </figcaption>
          </figure>
        ))}
      </div>
      {decide}
      <div className="row">
        {reportId && (
          <button className="secondary" onClick={() => void run(async () => {
            const res = await rpc<{ date_of_birth: string; gender: string }>('admin_reveal_private', { p_user_id: userId, p_report_id: reportId, p_reason: reason });
            setSecret(res);
          })}>Show birth date (logged)</button>
        )}
      </div>
      {secret && <p>Born {secret.date_of_birth}. Gender: {secret.gender}.</p>}
      <h3>History</h3>
      {!u.actions.length && <p className="muted">No actions.</p>}
      {u.actions.map((a, i) => <p key={i}>{new Date(a.at).toLocaleString()} · {a.action}: {a.reason}</p>)}
      <h3>Reports about them</h3>
      {!u.reports.length && <p className="muted">None.</p>}
      {u.reports.map((r) => <p key={r.id}>{new Date(r.at).toLocaleString()} · {r.reason} · {r.status}</p>)}
    </div>
  );
}
