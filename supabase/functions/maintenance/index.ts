// Run every minute with the service key: deletes queued files and sends notifications.
import { drainStorageQueue, env, HttpError, rpc, SERVICE, serve } from '../_shared/http.ts';
import { pushProvider } from '../_shared/push.ts';

serve(async (req) => {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  if (!SERVICE() || token !== SERVICE()) throw new HttpError(401, 'sign_in');

  const provider = pushProvider(env('PUSH_PROVIDER'), env('APP_ENV'));
  const files = await drainStorageQueue();
  let notified = 0;
  if (provider) {
    const due = await rpc<{ token: string }[]>('service_take_notifications', {});
    notified = await provider.send(due.map((d) => d.token));
  }
  return { ok: true, files, notified };
});
