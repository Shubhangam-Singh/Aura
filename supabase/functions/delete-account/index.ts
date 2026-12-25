import { deleteLogin, drainStorageQueue, requireUser, rpc, serve } from '../_shared/http.ts';

serve(async (req) => {
  const caller = await requireUser(req);
  // Data goes first, as the user. If a later step fails, the data is already gone.
  await rpc('delete_my_account', {}, caller.token);
  await drainStorageQueue().catch(() => console.error('file cleanup deferred'));
  if (!(await deleteLogin(caller.id))) console.error('login removal deferred');
  return { ok: true };
});
