'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { emailSchema, otpSchema } from '@aura/shared';
import { supabase } from './supabase';
import { Loading, Problem } from './ui';

/** Email code sign-in, then renders its children with the session. */
export function SignedIn({ children, title }: { children: (session: Session) => ReactNode; /** For pages whose own heading needs a session. */ title?: string }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState('');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    try {
      const { data } = supabase().auth.onAuthStateChange((_e, s) => setSession(s));
      return () => data.subscription.unsubscribe();
    } catch (e) {
      setBroken((e as Error).message);
    }
  }, []);

  if (broken) return <Problem>{broken}</Problem>;
  if (session === undefined) return <Loading />;
  if (session) return <>{children(session)}</>;

  async function sendCode(address: string) {
    // shouldCreateUser false: these pages never make new accounts.
    const res = await supabase().auth.signInWithOtp({ email: address, options: { shouldCreateUser: false } });
    if (res.error && res.error.status !== 422 && res.error.status !== 400) {
      return setError(res.error.status === 429 ? 'Too many codes asked for. Wait a minute and try again.' : 'The code could not be sent. Check the connection and try again.');
    }
    setSent(true);
    setWait(30);
  }

  async function resend() {
    if (busy) return;
    setError('');
    setCode('');
    setBusy(true);
    try {
      await sendCode(email);
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (!sent) {
        const parsed = emailSchema.safeParse(email);
        if (!parsed.success) return setError('Enter a whole email address.');
        setEmail(parsed.data);
        await sendCode(parsed.data);
      } else {
        if (!otpSchema.safeParse(code).success) return setError('Enter the 6-digit code.');
        const res = await supabase().auth.verifyOtp({ email, token: code, type: 'email' });
        if (res.error) return setError('That code did not work. Check it, or send a new one.');
      }
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <form onSubmit={submit} className="card">
      {!sent ? (
        <label>
          Email
          <input type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      ) : (
        <>
          <p>If there is an account for <strong>{email}</strong>, a 6-digit code is on its way.</p>
          <label>
            Code
            <input inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </label>
        </>
      )}
      {error && <Problem>{error}</Problem>}
      <button disabled={busy} style={{ width: '100%' }}>{busy ? 'One moment…' : sent ? 'Sign in' : 'Send me a code'}</button>
      {sent && (
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="secondary small" disabled={wait > 0 || busy} onClick={() => void resend()}>
            {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
          </button>
          <button type="button" className="secondary small" onClick={() => { setSent(false); setCode(''); setError(''); }}>Use another email</button>
        </div>
      )}
    </form>
  );
  return title ? <div className="narrow"><h1>{title}</h1>{form}</div> : form;
}

export const signOut = () => supabase().auth.signOut({ scope: 'local' });
