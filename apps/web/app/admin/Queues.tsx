'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { POSES } from '@aura/shared';
import { clampIndex, shortcut } from '../../lib/logic';
import { mediaUrls, rpc } from '../../lib/supabase';
import { useEvery, useLoad } from '../../lib/useLoad';

type Verification = { id: string; user_id: string; first_name: string; pose_code: string; selfie_path: string; photo_paths: string[]; photo_ids: string[] };
type PhotoItem = { id: string; user_id: string; first_name: string; path: string; photo_position: number };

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
          <h2>{v.first_name}</h2>
          <p>Asked to: <strong>{POSES[v.pose_code] ?? v.pose_code}</strong></p>
          <p className="muted">Approve only if the selfie shows this pose and the same person as every photo, the photos are acceptable, and the name is a real first name.</p>
          <div className="photos">
            <figure><img src={url[v.selfie_path]} alt="Selfie" onLoad={() => loaded(v.selfie_path)} /><figcaption>Selfie</figcaption></figure>
            {v.photo_paths.map((p, i) => (
              <figure key={p}><img src={url[p]} alt={`Profile photo ${i + 1}`} onLoad={() => loaded(p)} /><figcaption>Photo {i + 1}</figcaption></figure>
            ))}
          </div>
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
          <h2>{p.first_name}, photo {p.photo_position}</h2>
          <div className="photos"><figure><img src={url[p.path]} alt="Photo to review" onLoad={() => loaded(p.path)} /></figure></div>
        </>
      )}
    />
  );
}

/** One at a time. A approve, R reject, J next, K previous. */
function Queue<T extends { id: string }>({ load, paths, review, render, onChange }: {
  load: () => Promise<T[]>;
  paths: (item: T) => string[];
  review: (item: T, approve: boolean, reason: string | null) => Promise<unknown>;
  render: (item: T, url: Record<string, string>, loaded: (path: string) => void) => ReactNode;
  onChange: () => void;
}) {
  const items = useLoad(load);
  useEvery(20_000, items.reload);
  const [index, setIndex] = useState(0);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const list = items.data ?? [];
  const at = clampIndex(index, list.length);
  const item = list[at];
  const wanted = item ? paths(item) : [];
  const key = `${item?.id}:${wanted.join()}`;
  const urls = useLoad(async () => ({ key, map: wanted.length ? await mediaUrls(wanted) : {} }), key);
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  // Nothing can be approved until every picture is actually on screen.
  const seen = urls.data?.key === key && wanted.every((p) => loaded.has(`${key}:${p}`));
  useEffect(() => setReason(''), [item?.id]);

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
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
    items.reload();
    onChange();
  }, [item, busy, seen, reason, review, items, onChange]);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      const what = shortcut(e.key, typing, e.ctrlKey || e.metaKey || e.altKey);
      if (what === 'approve') void decide(true);
      if (what === 'reject') void decide(false);
      if (what === 'next') setIndex((i) => clampIndex(i + 1, list.length));
      if (what === 'previous') setIndex((i) => clampIndex(i - 1, list.length));
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [decide, list.length]);

  if (items.error) return <p role="alert" className="error">{items.error}</p>;
  if (!items.data) return <p>Loading the queue…</p>;
  if (!item) return <p>Nothing waiting. <button className="secondary" onClick={items.reload}>Check again</button></p>;

  return (
    <div className="card">
      <p className="muted">{at + 1} of {list.length} waiting · A approve · R reject · J next · K previous</p>
      {urls.error && <p role="alert" className="error">{urls.error}</p>}
      {render(item, urls.data?.key === key ? urls.data.map : {}, (path) => setLoaded((s) => new Set(s).add(`${key}:${path}`)))}
      <label>
        Reason (needed to reject)
        <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row">
        <button disabled={busy || !seen} onClick={() => void decide(true)}>Approve (A)</button>
        <button className="danger" disabled={busy} onClick={() => void decide(false)}>Reject (R)</button>
        <button className="secondary" onClick={() => setIndex(clampIndex(at - 1, list.length))}>Previous (K)</button>
        <button className="secondary" onClick={() => setIndex(clampIndex(at + 1, list.length))}>Next (J)</button>
      </div>
    </div>
  );
}
