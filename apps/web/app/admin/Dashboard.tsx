'use client';
import { useEffect, useRef, useState } from 'react';
import { waited } from '../../lib/logic';
import { rpc } from '../../lib/supabase';
import { Icon, Problem } from '../../lib/ui';
import { useEvery, useLoad } from '../../lib/useLoad';
import { Crashes } from './Crashes';
import { Events } from './Events';
import { Filter } from './Filter';
import { People } from './People';
import { PhotoQueue, SelfieQueue } from './Queues';
import { Flagged, Reports } from './Reports';

type Counts = {
  verifications: number; photos: number; reports: number; urgent: number; flagged_messages: number;
  oldest_verification: string | null; oldest_photo: string | null; oldest_report: string | null; oldest_flagged: string | null;
};
type Tab = { id: string; label: string; n?: number; oldest?: string | null };

export function Dashboard() {
  const [tab, setTab] = useState('reports');
  const counts = useLoad(() => rpc<Counts>('admin_counts'));
  const { reload } = counts;
  useEffect(reload, [tab, reload]);
  useEvery(20_000, counts.reload);
  const list = useRef<HTMLDivElement>(null);
  // On a phone the row of tabs scrolls: keep the chosen one in view, again once the numbers have made the row wider.
  // Only the row moves, never the page: the numbers refresh while someone may be writing further down.
  const counted = !!counts.data;
  useEffect(() => {
    const row = list.current;
    const chosen = row?.querySelector('[aria-selected=true]')?.getBoundingClientRect();
    if (row && chosen) row.scrollLeft += chosen.left + chosen.width / 2 - row.getBoundingClientRect().left - row.clientWidth / 2;
  }, [tab, counted]);
  const c = counts.data;
  const tabs: Tab[] = [
    { id: 'reports', label: 'Reports', n: c?.reports, oldest: c?.oldest_report },
    { id: 'selfies', label: 'Selfie checks', n: c?.verifications, oldest: c?.oldest_verification },
    { id: 'photos', label: 'Photos', n: c?.photos, oldest: c?.oldest_photo },
    { id: 'flagged', label: 'Flagged messages', n: c?.flagged_messages, oldest: c?.oldest_flagged },
    { id: 'people', label: 'People' },
    { id: 'events', label: 'Events' },
    { id: 'filter', label: 'Word filter' },
    { id: 'crashes', label: 'Crashes' },
  ];
  return (
    <>
      {c && c.urgent > 0 && tab !== 'reports' ? (
        <div className="notice" style={{ borderLeft: '6px solid var(--danger)' }}>
          <Icon name="report" tint="var(--danger)" />
          <p className="grow"><strong>{c.urgent} urgent {c.urgent === 1 ? 'report is' : 'reports are'} waiting.</strong> Handle {c.urgent === 1 ? 'it' : 'them'} first.</p>
          <button className="small" onClick={() => setTab('reports')}>Open reports</button>
        </div>
      ) : null}
      <div ref={list} className="tabs" role="tablist" aria-label="Queues and tools">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
            {t.n ? <span className={`pill ${t.id === 'reports' && c?.urgent ? 'hot' : ''}`}>{t.n}{t.oldest ? ` · ${waited(t.oldest)}` : ''}</span> : null}
          </button>
        ))}
      </div>
      {counts.error && <Problem>{counts.error}</Problem>}
      {tab === 'reports' && <Reports onChange={counts.reload} />}
      {tab === 'selfies' && <SelfieQueue onChange={counts.reload} />}
      {tab === 'photos' && <PhotoQueue onChange={counts.reload} />}
      {tab === 'flagged' && <Flagged onChange={counts.reload} />}
      {tab === 'events' && <Events />}
      {tab === 'people' && <People />}
      {tab === 'filter' && <Filter />}
      {tab === 'crashes' && <Crashes />}
    </>
  );
}
