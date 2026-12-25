'use client';
import { useState } from 'react';
import { rpc } from '../../lib/supabase';
import { useEvery, useLoad } from '../../lib/useLoad';
import { PhotoQueue, SelfieQueue } from './Queues';
import { Flagged, Reports } from './Reports';
import { Events } from './Events';
import { Filter } from './Filter';
import { Crashes } from './Crashes';
import { People } from './People';

type Counts = { verifications: number; photos: number; reports: number; urgent: number; flagged_messages: number };

export function Dashboard() {
  const [tab, setTab] = useState('selfies');
  const counts = useLoad(() => rpc<Counts>('admin_counts'), tab);
  useEvery(20_000, counts.reload);
  const c = counts.data;
  const tabs = [
    ['selfies', `Selfie checks (${c?.verifications ?? '…'})`],
    ['photos', `Photos (${c?.photos ?? '…'})`],
    ['reports', `Reports (${c?.reports ?? '…'}${c?.urgent ? `, ${c.urgent} urgent` : ''})`],
    ['flagged', `Flagged messages (${c?.flagged_messages ?? '…'})`],
    ['people', 'People'],
    ['events', 'Events'],
    ['filter', 'Word filter'],
    ['crashes', 'Crashes'],
  ] as const;
  return (
    <>
      <div className="row" role="tablist" style={{ marginBottom: 16 }}>
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className="secondary" onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {counts.error && <p role="alert" className="error">{counts.error}</p>}
      {tab === 'selfies' && <SelfieQueue onChange={counts.reload} />}
      {tab === 'photos' && <PhotoQueue onChange={counts.reload} />}
      {tab === 'reports' && <Reports onChange={counts.reload} />}
      {tab === 'flagged' && <Flagged onChange={counts.reload} />}
      {tab === 'events' && <Events />}
      {tab === 'people' && <People />}
      {tab === 'filter' && <Filter />}
      {tab === 'crashes' && <Crashes />}
    </>
  );
}
