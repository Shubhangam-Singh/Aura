'use client';
import { rpc } from '../../lib/supabase';
import { Empty, Loading, Problem } from '../../lib/ui';
import { useLoad } from '../../lib/useLoad';

type Crash = { created_at: string; platform: string; version: string; name: string; place: string };

export function Crashes() {
  const list = useLoad(() => rpc<Crash[]>('admin_crashes'));
  if (list.error) return <Problem>{list.error}</Problem>;
  if (!list.data) return <Loading />;
  if (!list.data.length) return <Empty icon="check" title="No crashes in the last 30 days" />;
  return (
    <>
      {list.data.map((c, i) => (
        <div key={i} className="card">
          <p className="muted small">{new Date(c.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {c.platform} {c.version}</p>
          <p><strong>{c.name}</strong></p>
          <pre>{c.place}</pre>
        </div>
      ))}
    </>
  );
}
