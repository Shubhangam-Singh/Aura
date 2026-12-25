import Link from 'next/link';
import { IDENTITY, LEGAL_PAGES, type IconName } from '@aura/shared';
import { Aura, Brand, Icon } from '../lib/ui';

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'scan', title: 'Scan the code', body: 'It is on the host’s screen at the event. You choose whether to show your photo, or only your aura.' },
  { icon: 'aura', title: 'Send one kind line', body: 'Pick a compliment from the list. They see your name and photo, so nobody is anonymous.' },
  { icon: 'inbox', title: 'Chat if they say hi', body: 'If they pass, it simply stays “Sent”. Nobody is ever told no.' },
];
const PROMISES: { icon: IconName; text: string }[] = [
  { icon: 'approved', text: 'A person checks every photo against a selfie before anyone joins a room.' },
  { icon: 'clock', text: 'You are visible only in a room you joined, and only until it ends.' },
  { icon: 'shield', text: 'Block or report from any profile, compliment or chat, in two taps. The other person is never told.' },
  { icon: 'quiet', text: 'No location, no map, no distance, no scores and no swiping.' },
];

export default function Home() {
  return (
    <main>
      <Brand />
      <section className="hero">
        <div>
          <h1>Meet someone at tonight’s event.</h1>
          <p>{IDENTITY.name} works only while you are both there. Join the room, say something kind, and when the night ends, so does the room.</p>
          <p className="muted">For college events, and for adults aged 18 and over. Ask the host for the app.</p>
        </div>
        <Aura className="aura" tags={['music', 'dance', 'sporty']} seed="welcome" />
      </section>

      <h2>How it works</h2>
      <ol className="steps">
        {STEPS.map((s) => (
          <li key={s.title}>
            <span className="badge"><Icon name={s.icon} size={28} /></span>
            <h3 style={{ marginTop: 0, fontSize: 20 }}>{s.title}</h3>
            <p>{s.body}</p>
          </li>
        ))}
      </ol>

      <h2>Safety first</h2>
      <ul className="promises">
        {PROMISES.map((p) => <li key={p.text}><Icon name={p.icon} /><span>{p.text}</span></li>)}
      </ul>

      <footer>
        <ul className="links">
          {LEGAL_PAGES.map((p) => <li key={p.slug}><Link href={`/legal/${p.slug}`}>{p.title}</Link></li>)}
          <li><Link href="/delete-account">Delete your account</Link></li>
          <li><a href={`mailto:${IDENTITY.supportEmail}`}>Contact support</a></li>
        </ul>
        <ul className="links small">
          <li><Link href="/host">For hosts</Link></li>
          <li><Link href="/admin">For moderators</Link></li>
        </ul>
      </footer>
    </main>
  );
}
