import { remove, requireUser, rpc, serve } from '../_shared/http.ts';
import { takeUpload } from '../_shared/register.ts';

serve(async (req) => {
  const caller = await requireUser(req);
  const body = (await req.json()) as { upload_path?: unknown; request_id?: unknown };
  const path = await takeUpload(caller, body.upload_path, 'selfies');
  const result = await rpc<{ ok: boolean }>('service_submit_selfie', {
    p_user: caller.id,
    p_request: typeof body.request_id === 'string' ? body.request_id : null,
    p_path: path,
  });
  if (!result.ok) await remove('selfies', [path]);
  return result;
});
