'use client';
import { useState } from 'react';
import { IDENTITY } from '@aura/shared';
import { SignedIn, signOut } from '../../lib/SignIn';
import { supabase } from '../../lib/supabase';

export default function DeleteAccount() {
  const [done, setDone] = useState(false);
  return (
    <main>
      <h1>Delete your account</h1>
      <p>This removes your profile, photos, selfies, room history, compliments, chats and messages at once. It cannot be undone.
        Report evidence may be kept for a limited time, as the Privacy Policy explains.</p>
      {done ? (
        <p className="ok" role="status">Your account and data have been deleted.</p>
      ) : (
        <SignedIn>{(session) => <Confirm email={session.user.email ?? ''} onDone={() => setDone(true)} />}</SignedIn>
      )}
      <p className="muted">Cannot sign in? Write to {IDENTITY.supportEmail}.</p>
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
    if (failed || !data?.ok) return setError('Could not delete the account. Try again, or email support.');
    await signOut();
    onDone();
  }
  return (
    <div className="card narrow">
      <p>Signed in as {email}.</p>
      <label>
        Type DELETE to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row">
        <button className="danger" disabled={typed !== 'DELETE' || busy} onClick={() => void remove()}>Delete my account</button>
        <button className="secondary" onClick={() => void signOut()}>Sign out</button>
      </div>
    </div>
  );
}
