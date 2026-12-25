/**
 * Keeps the grid still while someone is reading it. People who leave (or block you)
 * go at once; new arrivals wait behind the "New people" pill.
 * `shown` is null before the first load.
 */
export function splitRoom<T extends { user_id: string }>(latest: T[], shown: ReadonlySet<string> | null) {
  if (!shown) return { visible: latest, waiting: 0 };
  const visible = latest.filter((m) => shown.has(m.user_id));
  // An empty grid has nothing to protect from jumping.
  if (!visible.length) return { visible: latest, waiting: 0 };
  return { visible, waiting: latest.length - visible.length };
}
