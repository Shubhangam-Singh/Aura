'use client';
import { useRef, useState } from 'react';
import { REPORT_REASONS } from '@aura/shared';
import { useFeedback } from '../../lib/feedback';
import { mediaUrls, rpc } from '../../lib/supabase';
import { Loading, Problem } from '../../lib/ui';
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

const words = (text: string) => text.replace(/_/g, ' ');
const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const ACTIONS: Record<string, string> = {
  selfie_approve: 'Selfie approved', selfie_reject: 'Selfie rejected', photo_approve: 'Photo approved', photo_reject: 'Photo rejected',
  view_report: 'Report opened', report_reviewed: 'Report closed', report_unfounded: 'Report closed as unfounded', suspend: 'Suspended', ban: 'Banned',
  restore: 'Restored', remove_photo: 'Photo removed', view_private_details: 'Birth date looked at', flag_cleared: 'Message flag removed',
};
/** Reasons the system fills in by itself add nothing. */
const SILENT = ['report review', 'reviewed'];
const DONE = { suspend: 'Suspended', ban: 'Banned', restore: 'Restored' } as const;
const WHAT = {
  suspend: 'They leave every room and cannot use the app until someone restores them.',
  ban: 'They leave every room, and this email address cannot be used again.',
  restore: 'They can use the app again.',
} as const;

/** Status, history and reports. Birth date and preferences stay hidden unless asked for, and asking is logged. */
export function UserPanel({ userId, reportId }: { userId: string; reportId?: string }) {
  const user = useLoad(() => rpc<User | Deleted>('admin_get_user', { p_user_id: userId }), userId);
  const u = user.data && !('deleted' in user.data) ? user.data : null;
  const gone = user.data && 'deleted' in user.data ? user.data : null;
  const photos = u?.photos.map((p) => p.path) ?? [];
  const urls = useLoad(() => mediaUrls(photos), photos.join());
  const { said, ask } = useFeedback();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [secret, setSecret] = useState<{ date_of_birth: string; gender: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);

  async function run(work: () => Promise<unknown>, done?: string) {
    setError('');
    try {
      await work();
      setReason('');
      if (done) said(done);
      user.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  /** Every action needs a reason, and says so before asking anything else. */
  function withReason(go: () => void) {
    setError('');
    if (reason.trim()) return go();
    setError('Write a reason first.');
    field.current?.focus();
  }
  const name = u?.first_name ?? 'this account';
  const act = (action: keyof typeof DONE) => withReason(() => ask({
    title: `${action[0]!.toUpperCase()}${action.slice(1)} ${name}?`,
    body: WHAT[action],
    action: `${action[0]!.toUpperCase()}${action.slice(1)}`,
    run: () => void run(() => rpc('admin_user_action', { p_user_id: userId, p_action: action, p_reason: reason }), `${DONE[action]}: ${name}`),
  }));

  if (user.error) return <Problem>{user.error}</Problem>;
  if (!user.data) return <Loading>Loading this person…</Loading>;
  const decide = (
    <>
      <label>
        Reason (needed for every action)
        <input ref={field} value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} maxLength={500} />
      </label>
      {error && <Problem>{error}</Problem>}
      <div className="row">
        {/* Only what would change something. */}
        {u?.status !== 'suspended' && <button className="danger" onClick={() => act('suspend')}>Suspend</button>}
        {u?.status !== 'banned' && <button className="danger" onClick={() => act('ban')}>Ban</button>}
        {(!u || ['suspended', 'banned', 'under_review'].includes(u.status)) && <button className="secondary" onClick={() => act('restore')}>Restore</button>}
        {reportId && u && (
          <button className="secondary" onClick={() => withReason(() => void run(async () => {
            setSecret(await rpc<{ date_of_birth: string; gender: string }>('admin_reveal_private', { p_user_id: userId, p_report_id: reportId, p_reason: reason }));
          }))}>Show birth date (logged)</button>
        )}
      </div>
    </>
  );
  if (!u) {
    // The decision then follows the email address, so deleting an account is no way out, and no trap either.
    return (
      <div className="card">
        <h2>Deleted account</h2>
        <p className="muted">You can still decide. Suspend and ban apply to the address and any account it has now. Restore undoes only what this old account caused.</p>
        {gone?.now.map((a) => <p key={a.id}>The address now belongs to <strong>{a.first_name ?? 'an unfinished account'}</strong>: {words(a.status)}.</p>)}
        {decide}
      </div>
    );
  }
  return (
    <div className="card">
      <h2>{u.first_name ?? 'No name'} · {words(u.status)}</h2>
      <p className="muted">Selfie check: {words(u.verification_status)}. {u.bio ? `Bio: ${u.bio}` : 'No bio.'}</p>
      {urls.error && <Problem>{urls.error}</Problem>}
      <div className="photos">
        {u.photos.map((p) => (
          <figure key={p.id}>
            <img src={urls.data?.[p.path]} alt="Profile" />
            <figcaption>{words(p.status)}</figcaption>
            <button className="danger small" onClick={() => withReason(() => ask({
              title: 'Remove this photo?', body: 'If it is the main photo, they need a new selfie check.', action: 'Remove photo',
              run: () => void run(() => rpc('admin_remove_photo', { p_photo_id: p.id, p_reason: reason }), 'Photo removed'),
            }))}>Remove</button>
          </figure>
        ))}
      </div>
      {decide}
      {secret && <p style={{ marginTop: 12 }}>Born {secret.date_of_birth}. Gender: {words(secret.gender)}.</p>}
      <h3>History</h3>
      {!u.actions.length && <p className="muted">No actions.</p>}
      {u.actions.map((a, i) => <p key={i} className="small">{when(a.at)} · {ACTIONS[a.action] ?? words(a.action)}{a.reason && a.reason !== a.action && !SILENT.includes(a.reason) ? `: ${a.reason}` : ''}</p>)}
      <h3>Reports about them</h3>
      {!u.reports.length && <p className="muted">None.</p>}
      {u.reports.map((r) => <p key={r.id} className="small">{when(r.at)} · {REPORT_REASONS.find((x) => x.id === r.reason)?.label ?? words(r.reason)} · {r.status}</p>)}
    </div>
  );
}
