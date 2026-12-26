import { Platform } from 'react-native';
import type { Api } from './api';
import type { AppConfig } from './config';
import { demoFromLink } from '../demo/scenarios';
import { supabaseApi } from './supabaseApi';

export type Start = { api: Api; emailDomain: string } | { problem: string };

const HINTS = {
  email: 'This is the demo. Type any address: nothing is sent.',
  code: 'This is the demo. Type any six digits.',
  event: 'This is the demo. The code is PARTY NGHT7.',
  photos: 'This is the demo. Any picture works. It stays on this phone, and nobody checks it.',
  selfie: 'This is the demo. The picture stays on this phone, and nobody checks it.',
  report: 'This is the demo. Nobody reads this. In the real app a person does.',
};

/** The real server, unless the configuration says demo. A bad configuration stops here: no screen can be reached. */
export function startApp(read: () => AppConfig, demoApp = false): Start {
  try {
    const c = read();
    if (c.missing) return { problem: 'This build has no server address. See README.md.' };
    if (!c.demo) return { api: supabaseApi(c.url, c.key), emailDomain: c.emailDomain };
    const api = demoFromLink(Platform.OS === 'web' ? window.location.search : '');
    return { api: demoApp ? Object.assign(api, { demoHints: HINTS }) : api, emailDomain: '' };
  } catch (e) {
    return { problem: (e as Error).message };
  }
}
