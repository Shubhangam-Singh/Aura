'use client';
import { SignedIn, signOut } from '../../lib/SignIn';
import { MfaGate } from './MfaGate';
import { Dashboard } from './Dashboard';

export default function Admin() {
  return (
    <main>
      <h1>Moderation</h1>
      <SignedIn>
        {(session) => (
          <>
            <p className="row muted">
              Signed in as {session.user.email}
              <button className="secondary" onClick={() => void signOut()}>Sign out</button>
            </p>
            <MfaGate><Dashboard /></MfaGate>
          </>
        )}
      </SignedIn>
    </main>
  );
}
