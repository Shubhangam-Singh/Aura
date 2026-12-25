export const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function timeLeft(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.ceil((Date.parse(iso) - now) / 60_000));
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m left` : `${minutes}m left`;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Today, Yesterday, a weekday, or a date. By the calendar where the phone is. */
export function dayName(iso: string, now = new Date()) {
  const then = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(then)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return then.toLocaleDateString([], { weekday: 'long' });
  return then.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

/** For a list: the time today, otherwise the day. */
export const shortWhen = (iso: string, now = new Date()) => {
  const day = dayName(iso, now);
  return day === 'Today' ? clock(iso) : day;
};

/** A reviewer's note, closed with one full stop however it was typed. */
export const sentence = (text: string) => `${text.trim().replace(/[.\s]+$/, '')}.`;
