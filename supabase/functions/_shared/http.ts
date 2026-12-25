// Small helpers so the functions need no third-party packages.
// Never log request bodies, file paths, tokens or emails.

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Promise<Response>): void;
};

export const env = (name: string) => Deno.env.get(name) ?? '';

const BASE = () => env('SUPABASE_URL');
const ANON = () => env('SUPABASE_ANON_KEY');
export const SERVICE = () => env('SUPABASE_SERVICE_ROLE_KEY');

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

export function serve(handler: (req: Request) => Promise<unknown>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return reply({ ok: false, error: 'method' }, 405);
    try {
      return reply(await handler(req));
    } catch (e) {
      if (e instanceof HttpError) return reply({ ok: false, error: e.code }, e.status);
      console.error('function failed', e instanceof Error ? e.name : 'unknown');
      return reply({ ok: false, error: 'server' }, 500);
    }
  });
}

function keyHeaders(key: string, token = key): Record<string, string> {
  return { apikey: key, ...(token.startsWith('eyJ') ? { authorization: `Bearer ${token}` } : {}) };
}

export type Caller = { id: string; token: string };

export async function requireUser(req: Request): Promise<Caller> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  if (!token) throw new HttpError(401, 'sign_in');
  const res = await fetch(`${BASE()}/auth/v1/user`, { headers: keyHeaders(ANON(), token) });
  if (!res.ok) throw new HttpError(401, 'sign_in');
  const user = (await res.json()) as { id?: string };
  if (!user.id) throw new HttpError(401, 'sign_in');
  return { id: user.id, token };
}

/** Calls a database function as the given user, or with the service key. */
export async function rpc<T>(name: string, args: unknown, token?: string): Promise<T> {
  const headers = token ? keyHeaders(ANON(), token) : keyHeaders(SERVICE());
  const res = await fetch(`${BASE()}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(args ?? {}),
  });
  if (!res.ok) throw new HttpError(res.status === 401 || res.status === 403 ? 403 : 500, 'database');
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

const objectUrl = (bucket: string, path: string) =>
  `${BASE()}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;

export async function download(bucket: string, path: string): Promise<Uint8Array> {
  const res = await fetch(objectUrl(bucket, path), { headers: keyHeaders(SERVICE()) });
  if (!res.ok) throw new HttpError(400, 'no_upload');
  return new Uint8Array(await res.arrayBuffer());
}

export async function upload(bucket: string, path: string, bytes: Uint8Array) {
  const res = await fetch(objectUrl(bucket, path), {
    method: 'POST',
    headers: { ...keyHeaders(SERVICE()), 'content-type': 'image/jpeg' },
    body: bytes as unknown as ArrayBuffer,
  });
  if (!res.ok) throw new HttpError(500, 'storage');
}

export async function remove(bucket: string, paths: string[]) {
  if (!paths.length) return true;
  const res = await fetch(`${BASE()}/storage/v1/object/${bucket}`, {
    method: 'DELETE',
    headers: { ...keyHeaders(SERVICE()), 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes: paths }),
  });
  return res.ok;
}

/** Returns paths relative to the project URL, because the function sees an internal host. */
export async function sign(bucket: string, paths: string[], seconds: number) {
  const res = await fetch(`${BASE()}/storage/v1/object/sign/${bucket}`, {
    method: 'POST',
    headers: { ...keyHeaders(SERVICE()), 'content-type': 'application/json' },
    body: JSON.stringify({ expiresIn: seconds, paths }),
  });
  if (!res.ok) throw new HttpError(500, 'storage');
  const rows = (await res.json()) as { path: string; signedURL: string | null }[];
  return rows.flatMap((r) => (r.signedURL ? [[r.path, `/storage/v1${r.signedURL}`] as const] : []));
}

export async function deleteLogin(userId: string) {
  const res = await fetch(`${BASE()}/auth/v1/admin/users/${userId}`, {
    method: 'DELETE',
    headers: keyHeaders(SERVICE()),
  });
  return res.ok;
}

export async function drainStorageQueue() {
  const rows = (await rpc<{ id: number; bucket: string; path: string }[]>('service_storage_deletions', {})) ?? [];
  const done: number[] = [];
  for (const bucket of new Set(rows.map((r) => r.bucket))) {
    const batch = rows.filter((r) => r.bucket === bucket);
    if (await remove(bucket, batch.map((r) => r.path))) done.push(...batch.map((r) => r.id));
  }
  if (done.length) await rpc('service_storage_deleted', { p_ids: done });
  return done.length;
}
