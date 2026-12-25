'use client';
import { useState } from 'react';
import { IDENTITY } from '@aura/shared';
import { SignedIn, signOut } from '../../lib/SignIn';
import { supabase } from '../../lib/supabase';
import { Brand, Icon, Problem } from '../../lib/ui';

export default function DeleteAccount() {
  const [done, setDone] = useState(false);
  return (
    <main className="narrow">
      <Brand />
      <h1>Delete your account</h1>
      <p>Your profile, photos, selfies, room history, compliments, chats and messages are removed at once. This cannot be undone.</p>
      <p className="muted small">If you were reported, a copy of that report may be kept for a limited time. The Privacy Policy explains how.</p>
      {done ? (
        <div className="notice ok" role="status"><Icon name="check" /><p>Your account and data have been deleted.</p></div>
      ) : (
        <SignedIn>{(session) => <Confirm email={session.user.email ?? ''} onDone={() => setDone(true)} />}</SignedIn>
      )}
      <p className="muted small">Cannot sign in? Write to <a href={`mailto:${IDENTITY.supportEmail}`}>{IDENTITY.supportEmail}</a>.</p>
    </main>
  );
}

function Confirm({ email, onDone }: { email: string; onDone: () => void }) {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function remove() {
    setBusy(true);
    setError('');
    const { data, error: failed } = await supabase().functions.invoke('delete-account', { body: {} });
    setBusy(false);
    if (failed || !data?.ok) return setError('Your account was not deleted. Check your connection and try again, or email support.');
    await signOut();
    onDone();
  }
  return (
    <div className="card">
      <p>Signed in as <strong>{email}</strong>.</p>
      <label>
        Type DELETE to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" />
      </label>
      {error && <Problem>{error}</Problem>}
      <div className="row">
        <button className="danger" disabled={typed.trim().toUpperCase() !== 'DELETE' || busy} onClick={() => void remove()}>{busy ? 'Deleting…' : 'Delete my account'}</button>
        <button className="secondary" onClick={() => void signOut()}>Sign out</button>
      </div>
    </div>
  );
}
