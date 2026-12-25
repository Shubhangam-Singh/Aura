import { createElement, type ReactNode } from 'react';
import Link from 'next/link';
import { auraBlobs, ICONS, IDENTITY, type IconName } from '@aura/shared';

export function Icon({ name, size = 24, tint = 'currentColor' }: { name: IconName; size?: number; tint?: string }) {
  return (
    <svg className="icon" aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name].map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

/** The same colour field as in the app, from the same numbers. */
export function Aura({ tags, seed, className }: { tags: string[]; seed: string; className?: string }) {
  const blobs = auraBlobs(tags, seed);
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden>
      <defs>
        {blobs.map((b, i) => (
          <radialGradient key={i} id={`${seed}-${i}`}>
            <stop offset="0" stopColor={b.color} stopOpacity="0.95" />
            <stop offset="0.55" stopColor={b.color} stopOpacity="0.45" />
            <stop offset="1" stopColor={b.color} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <rect width="100" height="100" fill="var(--surface)" />
      {blobs.map((b, i) => <circle key={i} cx={b.x * 100} cy={b.y * 100} r={b.r * 80} fill={`url(#${seed}-${i})`} />)}
    </svg>
  );
}

export function Brand() {
  return (
    <header className="top">
      <Link href="/">
        <Aura className="mark" tags={['music', 'dance', 'sporty']} seed="welcome" />
        {IDENTITY.name}
      </Link>
    </header>
  );
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <div className="notice error" role="alert">
      <Icon name="alert" />
      <p>{children}</p>
    </div>
  );
}

export const Loading = ({ children = 'Loading…' }: { children?: ReactNode }) => <p className="muted" role="status">{children}</p>;
