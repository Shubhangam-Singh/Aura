'use client';
import { useState } from 'react';
import { rpc } from '../../lib/supabase';
import { Empty, Loading, Problem } from '../../lib/ui';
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
      <form className="card" onSubmit={(e) => { e.preventDefault(); setOpen(null); setQuery(email.trim()); }}>
        <label>Find by email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <div className="row">
          <button>Search</button>
          {query && <button type="button" className="secondary" onClick={() => { setEmail(''); setQuery(''); setOpen(null); }}>Show everyone hidden</button>}
        </div>
      </form>
      <h2>{query ? `Results for ${query}` : 'Under review, suspended and banned'}</h2>
      {list.error && <Problem>{list.error}</Problem>}
      {!list.data && !list.error && <Loading />}
      {list.data?.length === 0 && <Empty icon="me" title={query ? 'Nobody has that email' : 'Nobody is hidden'} />}
      {list.data?.map((u) => (
        <div key={u.id}>
          <div className="item">
            <p><strong>{u.first_name ?? 'No name'}</strong> · {u.status.replace('_', ' ')} · {u.open_reports} open {u.open_reports === 1 ? 'report' : 'reports'} <span className="muted small">#{u.id.slice(0, 4)}</span></p>
            <button className="secondary" aria-expanded={open === u.id} onClick={() => setOpen(open === u.id ? null : u.id)}>{open === u.id ? 'Close' : 'Open'}</button>
          </div>
          {open === u.id && <UserPanel userId={u.id} />}
        </div>
      ))}
    </>
  );
}
