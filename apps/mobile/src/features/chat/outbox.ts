import type { Message } from '../../lib/api';

export type Pending = { client_id: string; body: string; status: 'sending' | 'sent' | 'failed'; error?: string; final?: boolean };
export type Line = { key: string; body: string; mine: boolean; status: 'sent' | 'sending' | 'failed'; error?: string; final?: boolean; at?: string };

/** A retry keeps its client_id, and the server stores each client_id once, so nothing is duplicated. */
export const addPending = (box: Pending[], client_id: string, body: string): Pending[] => [
  ...box.filter((p) => p.client_id !== client_id),
  { client_id, body, status: 'sending' },
];
/** `final`: the server read it and said no, so sending it again cannot help. */
export const markFailed = (box: Pending[], client_id: string, error: string, final = false): Pending[] =>
  box.map((p) => (p.client_id === client_id ? { ...p, status: 'failed', error, final } : p));
export const drop = (box: Pending[], client_id: string): Pending[] => box.filter((p) => p.client_id !== client_id);
export const markSent = (box: Pending[], client_id: string): Pending[] =>
  box.map((p) => (p.client_id === client_id ? { client_id, body: p.body, status: 'sent' } : p));
/** Forget what the loaded list already shows. Nothing else is ever dropped. */
export function settle(box: Pending[], messages: Message[], myId: string): Pending[] {
  const stored = new Set(messages.filter((m) => m.sender_id === myId).map((m) => m.client_id));
  const next = box.filter((p) => !stored.has(p.client_id));
  return next.length === box.length ? box : next;
}
/** A send that was interrupted by leaving or closing the app is offered again. */
export const restoreOutbox = (saved: Pending[]): Pending[] =>
  saved.map((p) => (p.status === 'sending' ? { ...p, status: 'failed', error: 'It may not have been sent.' } : p));

/** Oldest first. A message the server already has is never shown twice. */
export function chatLines(messages: Message[], box: Pending[], myId: string): Line[] {
  const stored = new Set(messages.filter((m) => m.sender_id === myId).map((m) => m.client_id));
  return [
    ...messages.map((m): Line => ({ key: m.client_id, body: m.body, mine: m.sender_id === myId, status: 'sent', at: m.created_at })),
    ...box
      .filter((p) => !stored.has(p.client_id))
      .map((p): Line => ({ key: p.client_id, body: p.body, mine: true, status: p.status, error: p.error, final: p.final })),
  ];
}
