import { router, type Href } from 'expo-router';

const AGAIN_MS = 800;
let last = { to: '', at: -AGAIN_MS };

/** Opens a screen once, however often it is tapped, so Back never leads to a copy of it. Another screen opens at once. */
export function open(href: Href) {
  const to = JSON.stringify(href);
  // Not the clock: that can be set back.
  const now = performance.now();
  if (last.to === to && now - last.at < AGAIN_MS) return;
  last = { to, at: now };
  router.push(href);
}

/** Going back ends the tap: the same screen may be opened again at once. */
export const forgetOpen = () => { last = { to: '', at: -AGAIN_MS }; };
