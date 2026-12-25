'use client';
import { rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';

type Crash = { created_at: string; platform: string; version: string; name: string; place: string };

export function Crashes() {
  const list = useLoad(() => rpc<Crash[]>('admin_crashes'));
  if (list.error) return <p role="alert" className="error">{list.error}</p>;
  if (!list.data) return <p>Loading…</p>;
  if (!list.data.length) return <p>No crashes reported in the last 30 days.</p>;
  return (
    <table>
      <thead><tr><th>When</th><th>Device</th><th>Error</th><th>Where</th></tr></thead>
      <tbody>
        {list.data.map((c, i) => (
          <tr key={i}>
            <td>{new Date(c.created_at).toLocaleString()}</td>
            <td>{c.platform} {c.version}</td>
            <td>{c.name}</td>
            <td><pre>{c.place}</pre></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
