import { router, type Href } from 'expo-router';

const AGAIN_MS = 600;
let last = 0;

/** Opens a screen once, however often it is tapped, so Back never leads to a copy of the same screen. */
export function open(href: Href) {
  if (Date.now() - last < AGAIN_MS) return;
  last = Date.now();
  router.push(href);
}
