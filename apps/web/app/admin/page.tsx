'use client';
import { FeedbackProvider } from '../../lib/feedback';
import { SignedIn, signOut } from '../../lib/SignIn';
import { Dashboard } from './Dashboard';
import { MfaGate } from './MfaGate';

export default function Admin() {
  return (
    <main>
      <FeedbackProvider>
        <SignedIn>
          {(session) => (
            <>
              <div className="between" style={{ marginBottom: 16 }}>
                <h1 style={{ margin: 0 }}>Moderation</h1>
                <div className="row small muted">
                  {session.user.email}
                  <button className="secondary small" onClick={() => void signOut()}>Sign out</button>
                </div>
              </div>
              <MfaGate><Dashboard /></MfaGate>
            </>
          )}
        </SignedIn>
      </FeedbackProvider>
    </main>
  );
}
