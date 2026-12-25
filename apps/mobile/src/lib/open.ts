import { router, type Href } from 'expo-router';

const AGAIN_MS = 800;
let last = { to: '', at: 0 };

/** Opens a screen once, however often it is tapped, so Back never leads to a copy of it. Another screen opens at once. */
export function open(href: Href) {
  const to = JSON.stringify(href);
  const now = Date.now();
  if (last.to === to && now - last.at < AGAIN_MS) return;
  last = { to, at: now };
  router.push(href);
}
