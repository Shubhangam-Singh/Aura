'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { rpc, supabase } from '../../lib/supabase';

type Stage =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'ready' }
  | { kind: 'challenge'; factorId: string }
  | { kind: 'enroll'; factorId: string; qr: string; secret: string }
  | { kind: 'error'; message: string };

/** Admins need the allowlist and a second factor. The database checks both on every request. */
export function MfaGate({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<Stage>({ kind: 'loading' });
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const check = useCallback(async () => {
    try {
      const me = await rpc<{ is_admin: boolean; mfa: boolean }>('admin_me');
      if (!me.is_admin) return setStage({ kind: 'denied' });
      if (me.mfa) return setStage({ kind: 'ready' });
      const factors = await supabase().auth.mfa.listFactors();
      if (factors.error) throw factors.error;
      const verified = factors.data.totp.find((f) => f.status === 'verified');
      if (verified) return setStage({ kind: 'challenge', factorId: verified.id });
      // Clear a half finished setup before starting again.
      for (const f of factors.data.all.filter((x) => x.status !== 'verified')) await supabase().auth.mfa.unenroll({ factorId: f.id });
      const enrolled = await supabase().auth.mfa.enroll({ factorType: 'totp' });
      if (enrolled.error) throw enrolled.error;
      setStage({ kind: 'enroll', factorId: enrolled.data.id, qr: enrolled.data.totp.qr_code, secret: enrolled.data.totp.secret });
    } catch {
      setStage({ kind: 'error', message: 'Could not check your access. Reload the page.' });
    }
  }, []);
  useEffect(() => void check(), [check]);

  async function verify(e: React.FormEvent, factorId: string) {
    e.preventDefault();
    setError('');
    const res = await supabase().auth.mfa.challengeAndVerify({ factorId, code });
    if (res.error) return setError('That code did not work.');
    await check();
  }

  if (stage.kind === 'loading') return <p>Checking access…</p>;
  if (stage.kind === 'error') return <p role="alert" className="error">{stage.message}</p>;
  if (stage.kind === 'denied') return <p role="alert" className="error">This account is not an admin.</p>;
  if (stage.kind === 'ready') return <>{children}</>;

  return (
    <form className="card narrow" onSubmit={(e) => void verify(e, stage.factorId)}>
      <h2>Second step</h2>
      {stage.kind === 'enroll' && (
        <>
          <p>Scan this with an authenticator app, then enter the code.</p>
          <img src={stage.qr} alt="Authenticator setup QR code" width={200} height={200} style={{ background: '#fff' }} />
          <p className="muted">Or type this key: <code>{stage.secret}</code></p>
        </>
      )}
      <label>
        Authenticator code
        <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <button>Continue</button>
    </form>
  );
}
