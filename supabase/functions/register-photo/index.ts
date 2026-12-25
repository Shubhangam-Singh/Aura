import { remove, requireUser, rpc, serve } from '../_shared/http.ts';
import { takeUpload } from '../_shared/register.ts';

serve(async (req) => {
  const caller = await requireUser(req);
  const body = (await req.json()) as { upload_path?: unknown; position?: unknown };
  const path = await takeUpload(caller, body.upload_path, 'photos');
  const result = await rpc<{ ok: boolean }>('service_add_photo', {
    p_user: caller.id,
    p_path: path,
    p_position: typeof body.position === 'number' ? body.position : null,
  });
  if (!result.ok) await remove('photos', [path]);
  return result;
});
