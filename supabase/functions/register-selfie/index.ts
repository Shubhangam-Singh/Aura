import { requireUser, serve } from '../_shared/http.ts';
import { takeUpload } from '../_shared/register.ts';
import { humanReview } from '../_shared/verification.ts';

serve(async (req) => {
  const caller = await requireUser(req);
  const body = (await req.json()) as { upload_path?: unknown; request_id?: unknown };
  const stored = await takeUpload(caller, body.upload_path, 'selfies');
  try {
    const result = await humanReview.submit({
      userId: caller.id,
      requestId: typeof body.request_id === 'string' ? body.request_id : null,
      selfiePath: stored.path,
    });
    if (!result.ok) await stored.discard();
    return result;
  } catch (e) {
    await stored.discard();
    throw e;
  }
});
