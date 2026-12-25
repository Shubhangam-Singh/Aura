'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { emailSchema, otpSchema } from '@aura/shared';
import { supabase } from './supabase';

/** Email code sign-in, then renders its children with the session. */
export function SignedIn({ children }: { children: (session: Session) => ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState('');

  useEffect(() => {
    try {
      const { data } = supabase().auth.onAuthStateChange((_e, s) => setSession(s));
      return () => data.subscription.unsubscribe();
    } catch (e) {
      setBroken((e as Error).message);
    }
  }, []);

  if (broken) return <p role="alert" className="error">{broken}</p>;
  if (session === undefined) return <p>Loading…</p>;
  if (session) return <>{children(session)}</>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!sent) {
        const parsed = emailSchema.safeParse(email);
        if (!parsed.success) return setError(parsed.error.issues[0]!.message);
        // shouldCreateUser false: these pages never make new accounts.
        const res = await supabase().auth.signInWithOtp({ email: parsed.data, options: { shouldCreateUser: false } });
        if (res.error && res.error.status !== 422 && res.error.status !== 400) return setError('Could not send the code. Try again.');
        setEmail(parsed.data);
        setSent(true);
      } else {
        if (!otpSchema.safeParse(code).success) return setError('Enter the 6 digit code.');
        const res = await supabase().auth.verifyOtp({ email, token: code, type: 'email' });
        if (res.error) return setError('That code did not work.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card narrow">
      <h2>Sign in</h2>
      {!sent ? (
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      ) : (
        <>
          <p>If there is an account for {email}, a code is on its way.</p>
          <label>
            Code
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </label>
        </>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      <button disabled={busy}>{sent ? 'Sign in' : 'Send me a code'}</button>
    </form>
  );
}

export const signOut = () => supabase().auth.signOut({ scope: 'local' });
