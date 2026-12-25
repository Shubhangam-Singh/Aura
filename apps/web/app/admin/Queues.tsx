'use client';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { POSES } from '@aura/shared';
import { useFeedback } from '../../lib/feedback';
import { clampIndex, shortcut, waited } from '../../lib/logic';
import { mediaUrls, rpc } from '../../lib/supabase';
import { Empty, Loading, Problem } from '../../lib/ui';
import { useEvery, useLoad } from '../../lib/useLoad';

type Verification = { id: string; user_id: string; first_name: string; pose_code: string; selfie_path: string; photo_paths: string[]; photo_ids: string[]; created_at: string };
type PhotoItem = { id: string; user_id: string; first_name: string; path: string; photo_position: number; created_at: string };

export function SelfieQueue({ onChange }: { onChange: () => void }) {
  return (
    <Queue<Verification>
      onChange={onChange}
      load={() => rpc('admin_verification_queue')}
      paths={(v) => [v.selfie_path, ...v.photo_paths]}
      review={(v, approve, reason) =>
        rpc('admin_review_verification', { p_id: v.id, p_approve: approve, p_reason: reason, p_photo_ids: v.photo_ids })}
      render={(v, url, loaded) => (
        <>
          <h2 style={{ marginTop: 16 }}>{v.first_name}</h2>
          <p>Asked to: <strong>{POSES[v.pose_code] ?? v.pose_code}</strong></p>
          <div className="photos">
            <figure><img src={url[v.selfie_path]} alt="Selfie" onLoad={() => loaded(v.selfie_path)} /><figcaption>Selfie</figcaption></figure>
            {v.photo_paths.map((p, i) => (
              <figure key={p}><img src={url[p]} alt={`Profile photo ${i + 1}`} onLoad={() => loaded(p)} /><figcaption>Photo {i + 1}</figcaption></figure>
            ))}
          </div>
          <p className="muted small">Approve only if the pose is right, it is the same person in every photo, the photos are acceptable, and the name is a real first name.</p>
        </>
      )}
    />
  );
}

export function PhotoQueue({ onChange }: { onChange: () => void }) {
  return (
    <Queue<PhotoItem>
      onChange={onChange}
      load={() => rpc('admin_photo_queue')}
      paths={(p) => [p.path]}
      review={(p, approve, reason) => rpc('admin_review_photo', { p_id: p.id, p_approve: approve, p_reason: reason })}
      render={(p, url, loaded) => (
        <>
          <h2 style={{ marginTop: 16 }}>{p.first_name}, photo {p.photo_position}</h2>
          <div className="photos"><figure><img src={url[p.path]} alt="Photo to review" onLoad={() => loaded(p.path)} /></figure></div>
        </>
      )}
    />
  );
}

/** One at a time. A approve, R reject, J next, K previous. */
function Queue<T extends { id: string; first_name: string; created_at: string }>({ load, paths, review, render, onChange }: {
  load: () => Promise<T[]>;
  paths: (item: T) => string[];
  review: (item: T, approve: boolean, reason: string | null) => Promise<unknown>;
  render: (item: T, url: Record<string, string>, loaded: (path: string) => void) => ReactNode;
  onChange: () => void;
}) {
  const items = useLoad(load);
  useEvery(20_000, items.reload);
  // By person, not by position: someone else finishing an item must not change who is on screen.
  const [chosen, setChosen] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { said } = useFeedback();
  const list = useMemo(() => items.data ?? [], [items.data]);
  const found = list.findIndex((x) => x.id === chosen);
  const at = found >= 0 ? found : 0;
  const go = useCallback((to: number) => setChosen(list[clampIndex(to, list.length)]?.id ?? null), [list]);
  const item = list[at];
  const wanted = item ? paths(item) : [];
  const key = `${item?.id}:${wanted.join()}`;
  const urls = useLoad(async () => ({ key, map: wanted.length ? await mediaUrls(wanted) : {} }), key);
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  // Nothing can be approved until every picture is actually on screen.
  const seen = urls.data?.key === key && wanted.every((p) => loaded.has(`${key}:${p}`));
  useEffect(() => {
    setReason('');
    if (item) setChosen(item.id);
    // Only when another person appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const decide = useCallback(async (approve: boolean) => {
    if (!item || busy) return;
    if (approve && !seen) {
      setError('Wait for every picture to load before approving.');
      return;
    }
    if (!approve && !reason.trim()) {
      setError('Write a reason first. The person will see it for selfies.');
      document.getElementById('reason')?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      await review(item, approve, approve ? null : reason.trim());
      setReason('');
      // On to the next person, not back to one that was skipped. After a failure the same person stays.
      setChosen(list[at + 1]?.id ?? list[at - 1]?.id ?? null);
      said(`${item.first_name}: ${approve ? 'approved' : 'rejected'}`);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
    items.reload();
    onChange();
  }, [item, busy, seen, reason, review, items, onChange, said, list, at]);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.repeat) return; // a key held down must not decide about the next person too
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      const what = shortcut(e.key, typing, e.ctrlKey || e.metaKey || e.altKey);
      // The key must not also be typed into the reason field that a reject moves to.
      if (what) e.preventDefault();
      if (what === 'approve') void decide(true);
      if (what === 'reject') void decide(false);
      if (what === 'next') go(at + 1);
      if (what === 'previous') go(at - 1);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [decide, go, at]);

  if (items.error) return <><Problem>{items.error}</Problem><button className="secondary" onClick={items.reload}>Try again</button></>;
  if (!items.data) return <Loading>Loading the queue…</Loading>;
  if (!item) return <Empty icon="check" title="Nothing waiting"><button className="secondary" onClick={items.reload}>Check again</button></Empty>;

  return (
    <div className="card">
      <div className="between">
        <p className="muted small" style={{ margin: 0 }}>{at + 1} of {list.length} waiting · asked {waited(item.created_at)}{waited(item.created_at) === 'just now' ? '' : ' ago'}</p>
        <p className="keys" style={{ margin: 0 }}><kbd>A</kbd> approve · <kbd>R</kbd> reject · <kbd>J</kbd> next · <kbd>K</kbd> previous</p>
      </div>
      {urls.error && <Problem>{urls.error}</Problem>}
      {render(item, urls.data?.key === key ? urls.data.map : {}, (path) => setLoaded((s) => new Set(s).add(`${key}:${path}`)))}
      <label>
        Reason (needed to reject)
        <input id="reason" value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} maxLength={300} />
      </label>
      {error && <Problem>{error}</Problem>}
      <div className="row">
        <button disabled={busy || !seen} onClick={() => void decide(true)}>{seen ? 'Approve' : 'Loading pictures…'}</button>
        <button className="danger" disabled={busy} onClick={() => void decide(false)}>Reject</button>
        {list.length > 1 && (
          <>
            <button className="secondary" onClick={() => go(at - 1)}>Previous</button>
            <button className="secondary" onClick={() => go(at + 1)}>Next</button>
          </>
        )}
      </div>
    </div>
  );
}
