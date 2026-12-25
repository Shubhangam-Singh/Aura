import { HttpError, requireUser, rpc, serve } from '../_shared/http.ts';
import { takeUpload } from '../_shared/register.ts';

serve(async (req) => {
  const caller = await requireUser(req);
  const body = (await req.json()) as { upload_path?: unknown; position?: unknown };
  const position = body.position ?? null;
  if (position !== null && !(Number.isInteger(position) && (position as number) >= 1 && (position as number) <= 3)) {
    throw new HttpError(400, 'invalid');
  }
  const stored = await takeUpload(caller, body.upload_path, 'photos', true);
  // Whatever goes wrong, never leave a file that no row points to.
  try {
    const result = await rpc<{ ok: boolean }>('service_add_photo', {
      p_user: caller.id,
      p_path: stored.path,
      p_position: position,
      p_thumb: stored.thumb,
    });
    if (!result.ok) await stored.discard();
    return result;
  } catch (e) {
    await stored.discard();
    throw e;
  }
});
