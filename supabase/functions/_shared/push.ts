// The only text ever pushed. A lock screen must not reveal the app's purpose or name anyone.
export const PUSH_TEXT = 'You have something new';

export interface PushProvider {
  send(tokens: string[]): Promise<number>;
}

const expo: PushProvider = {
  async send(tokens) {
    for (let i = 0; i < tokens.length; i += 100) {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(tokens.slice(i, i + 100).map((to) => ({ to, body: PUSH_TEXT }))),
      });
    }
    return tokens.length;
  },
};

/** Sends nothing. Counts only, for local development. */
const fake: PushProvider = { send: async (tokens) => tokens.length };

/** Returns null when push is off. Anything but APP_ENV=development counts as production. */
export function pushProvider(name: string, appEnv: string): PushProvider | null {
  if (!name) return null;
  if (name === 'expo') return expo;
  if (name === 'fake' && appEnv === 'development') return fake;
  throw new Error(name === 'fake' ? 'The fake push provider cannot run in production' : 'Unknown PUSH_PROVIDER');
}
