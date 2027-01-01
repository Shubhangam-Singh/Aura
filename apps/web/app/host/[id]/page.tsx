'use client';
import { useCallback, useEffect, useState, use } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { IDENTITY, joinLink, spacedCode } from '@aura/shared';
import { codeExpiresAt, notOpen } from '../../../lib/logic';
import { SignedIn } from '../../../lib/SignIn';
import { rpc } from '../../../lib/supabase';
import { FeedbackProvider, useFeedback } from '../../../lib/feedback';
import { Icon, Loading, Problem } from '../../../lib/ui';
import { useWakeLock } from '../../../lib/useWakeLock';

type Screen = {
  name: string;
  venue_label: string;
  join_mode: 'rotating' | 'poster';
  status: 'draft' | 'live' | 'ended';
  code: string | null;
  seconds_left: number | null;
  count: number;
};

export default function HostScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <FeedbackProvider>
      <SignedIn title="Host screen">{() => <Code eventId={id} />}</SignedIn>
    </FeedbackProvider>
  );
}

function Code({ eventId }: { eventId: string }) {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [shown, setShown] = useState<{ code: string; image: string; expiresAt: number } | null>(null);
  const [startsAt, setStartsAt] = useState<string>();
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const show = useCallback(async (code: string, expiresAt: number) => {
    const image = await QRCode.toDataURL(joinLink(IDENTITY.scheme, code), { margin: 1, width: 900, errorCorrectionLevel: 'M' });
    setShown({ code, image, expiresAt });
  }, []);

  const refresh = useCallback(async () => {
    const asked = Date.now();
    try {
      const [data, events] = await Promise.all([
        rpc<Screen>('host_get_code', { p_event_id: eventId }),
        rpc<{ id: string; starts_at: string }[]>('host_list_events'),
      ]);
      setScreen(data);
      setStartsAt(events.find((e) => e.id === eventId)?.starts_at);
      setError('');
      if (data.join_mode === 'rotating') {
        if (data.code) await show(data.code, codeExpiresAt(asked, data.seconds_left ?? 0));
        else setShown(null);
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, [eventId, show]);

  useEffect(() => {
    void refresh();
    const poll = setInterval(() => void refresh(), 5000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [refresh]);

  useWakeLock();
  const { ask } = useFeedback();

  async function newPoster() {
    try {
      const res = await rpc<{ code: string }>('host_new_poster_code', { p_event_id: eventId });
      await show(res.code, Number.MAX_SAFE_INTEGER);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!screen) {
    return (
      <main className="narrow">
        {error ? <Problem>{error}</Problem> : <Loading>Getting the code…</Loading>}
        <p><Link href="/host">Back to your events</Link></p>
      </main>
    );
  }
  const poster = screen.join_mode === 'poster';
  // Never leave an expired code on screen.
  const live = shown && now < shown.expiresAt;
  const closed = notOpen(screen.status, startsAt, (iso) => new Date(iso).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }), now);
  const askPoster = () => ask({ title: 'Make a new poster code?', body: 'Posters you have already printed will stop working.', action: 'Make a new code', run: () => void newPoster() });

  return (
    <main className="host" style={{ maxWidth: 'none' }}>
      {closed && !(poster && live) ? (
        <div className="waiting"><Icon name="clock" size={56} tint="var(--marigold)" /><h2>{closed}</h2></div>
      ) : live ? (
        <div className="qr"><img src={shown.image} alt="QR code to join the event" /></div>
      ) : poster ? (
        <div className="waiting"><Icon name="scan" size={56} tint="var(--marigold)" /><h2>No poster code on screen</h2><p className="muted">A code is shown only once, so print it right away.</p></div>
      ) : (
        <div className="waiting" role="alert"><Icon name="refresh" size={56} tint="var(--marigold)" /><h2>Waiting for a new code…</h2></div>
      )}
      <div className="side">
        <div>
          <h1>{screen.name}</h1>
          <p className="how muted">{screen.venue_label}</p>
        </div>
        {/* A poster is printed before the event, so its code stays on screen, with a warning. */}
        {closed && poster && live && <p className="early noprint" role="status"><Icon name="clock" size={26} tint="var(--marigold)" />{`This code does not work yet. ${closed}`}</p>}
        {live && (!closed || poster) && (
          <>
            <p className="how">Scan in the {IDENTITY.name} app, or type:</p>
            <p className={poster ? 'code long' : 'code'}>{spacedCode(shown.code)}</p>
          </>
        )}
        <p className={`count noprint ${error ? 'muted' : ''}`}>{screen.count} in the room{error ? ', last we knew' : ''}</p>
        <p className={`state noprint ${error ? 'error' : 'ok'}`} role={error ? 'alert' : undefined}>
          <Icon name={error ? 'offline' : 'check'} size={26} />
          {error ? 'Connection lost. Trying again…' : 'Connected'}
        </p>
        <div className="row noprint">
          {poster && <button className="small" onClick={askPoster}>New poster code</button>}
          {poster && live && <button className="secondary small" onClick={() => window.print()}>Print</button>}
          <Link className="button secondary small" href="/host">Your events</Link>
        </div>
      </div>
    </main>
  );
}
