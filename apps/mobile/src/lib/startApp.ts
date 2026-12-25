import type { Api } from './api';
import type { AppConfig } from './config';
import { demoApi } from './demoApi';
import { supabaseApi } from './supabaseApi';

export type Start = { api: Api; emailDomain: string } | { problem: string };

/** The real server, unless the configuration says demo. A bad configuration stops here: no screen can be reached. */
export function startApp(read: () => AppConfig): Start {
  try {
    const c = read();
    if (c.missing) return { problem: 'This build has no server address. See README.md.' };
    return { api: c.demo ? demoApi() : supabaseApi(c.url, c.key), emailDomain: c.emailDomain };
  } catch (e) {
    return { problem: (e as Error).message };
  }
}
