'use client';
import { useCallback, useEffect, useState, use } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { IDENTITY, joinLink, spacedCode } from '@aura/shared';
import { codeExpiresAt } from '../../../lib/logic';
import { SignedIn } from '../../../lib/SignIn';
import { rpc } from '../../../lib/supabase';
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
    <SignedIn>{() => <Code eventId={id} />}</SignedIn>
  );
}

function Code({ eventId }: { eventId: string }) {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [shown, setShown] = useState<{ code: string; image: string; expiresAt: number } | null>(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const show = useCallback(async (code: string, expiresAt: number) => {
    const image = await QRCode.toDataURL(joinLink(IDENTITY.scheme, code), { margin: 1, width: 900, errorCorrectionLevel: 'M' });
    setShown({ code, image, expiresAt });
  }, []);

  const refresh = useCallback(async () => {
    const asked = Date.now();
    try {
      const data = await rpc<Screen>('host_get_code', { p_event_id: eventId });
      setScreen(data);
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

  async function newPoster() {
    if (!window.confirm('Old posters will stop working. Continue?')) return;
    try {
      const res = await rpc<{ code: string }>('host_new_poster_code', { p_event_id: eventId });
      await show(res.code, Number.MAX_SAFE_INTEGER);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!screen) {
    return (
      <div className="host">
        {error ? <p role="alert" className="error">{error}</p> : <p>Loading…</p>}
        <Link href="/host">Back</Link>
      </div>
    );
  }
  const poster = screen.join_mode === 'poster';
  // Never leave an expired code on screen.
  const live = shown && now < shown.expiresAt;

  return (
    <div className="host">
      <h1>{screen.name}</h1>
      <p className="muted">{screen.venue_label}</p>
      {error && <p role="alert" className="error">Connection lost. {error}</p>}
      {screen.status !== 'live' && !(poster && live) ? (
        <h2>{screen.status === 'ended' ? 'This event has ended.' : 'This event is not live yet.'}</h2>
      ) : live ? (
        <>
          <div className="qr">
            <img src={shown.image} alt="QR code to join the event" />
          </div>
          <p className="code">{spacedCode(shown.code)}</p>
          <p>Scan in the {IDENTITY.name} app, or type the code.</p>
        </>
      ) : poster ? (
        <p>Make a poster code to print. It is shown only once.</p>
      ) : (
        <h2 role="alert">Waiting for a new code…</h2>
      )}
      <p>{screen.count} in the room</p>
      <div className="row noprint">
        {poster && <button onClick={() => void newPoster()}>New poster code</button>}
        {poster && live && <button className="secondary" onClick={() => window.print()}>Print</button>}
        <Link href="/host">Back</Link>
      </div>
    </div>
  );
}
