// Short-lived links, issued only for files the caller may see right now.
import { requireUser, rpc, serve, sign } from '../_shared/http.ts';

const SECONDS = 300;

serve(async (req) => {
  const caller = await requireUser(req);
  const body = (await req.json()) as { paths?: unknown };
  const paths = Array.isArray(body.paths) ? body.paths.filter((p) => typeof p === 'string').slice(0, 600) : [];
  if (!paths.length) return { ok: true, urls: {}, expires_in: SECONDS };

  const allowed = await rpc<{ path: string; bucket: string }[]>('authorize_media', { p_paths: paths }, caller.token);
  const urls: Record<string, string> = {};
  for (const bucket of new Set(allowed.map((a) => a.bucket))) {
    const wanted = allowed.filter((a) => a.bucket === bucket).map((a) => a.path);
    for (const [path, url] of await sign(bucket, wanted, SECONDS)) urls[path] = url;
  }
  return { ok: true, urls, expires_in: SECONDS };
});
