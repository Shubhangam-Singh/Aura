'use client';
import { SignedIn, signOut } from '../../lib/SignIn';
import { MfaGate } from './MfaGate';
import { Dashboard } from './Dashboard';

export default function Admin() {
  return (
    <main>
      <h1>Moderation</h1>
      <SignedIn>{() => <MfaGate><Dashboard /></MfaGate>}</SignedIn>
      <p><button className="secondary" onClick={() => void signOut()}>Sign out</button></p>
    </main>
  );
}
