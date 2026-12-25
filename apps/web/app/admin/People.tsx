'use client';
import { useState } from 'react';
import { rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { UserPanel } from './UserPanel';

type Found = { id: string; first_name: string | null; status: string; open_reports: number };

/** For appeals and restores: everyone hidden or removed, or one person by email. */
export function People() {
  const [email, setEmail] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useLoad(() => rpc<Found[]>('admin_find_users', { p_email: query }), query);
  return (
    <>
      <form className="card row" onSubmit={(e) => { e.preventDefault(); setOpen(null); setQuery(email); }}>
        <label style={{ flex: 1 }}>Find by email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button>Search</button>
      </form>
      <p className="muted">{query ? `Results for ${query}` : 'Under review, suspended and banned accounts'}</p>
      {list.error && <p role="alert" className="error">{list.error}</p>}
      {!list.data && !list.error && <p>Loading…</p>}
      {list.data?.length === 0 && <p>Nobody found.</p>}
      {list.data?.map((u) => (
        <div key={u.id} className="card row">
          <span style={{ flex: 1 }}>{u.first_name ?? 'No name'} · {u.status.replace('_', ' ')} · {u.open_reports} open reports</span>
          <button className="secondary" onClick={() => setOpen(u.id)}>Open</button>
        </div>
      ))}
      {open && <UserPanel key={open} userId={open} />}
    </>
  );
}
