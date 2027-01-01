// Opens the real app exactly as people download it. It stops before an email is sent, because its server is the live one.
// Run: node apps/mobile/e2e/android-real.mjs <aura.apk>
import { expectCursor, expectInside, finish, flow, prepare, result } from './phone.mjs';

try {
  await prepare(process.argv[2]);
  if (await flow('real')) {
    await expectCursor('Email');
    expectInside('the email');
  }
} catch (e) {
  result(false, e.message);
} finally {
  process.exitCode = (await finish()) ? 1 : 0;
}
process.exit();
