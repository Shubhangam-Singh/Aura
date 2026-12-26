// Walks through the demo app exactly as people download it: a release build, no server, no development tools.
// Run: APP_ID=com.example.aura.demo node apps/mobile/e2e/android-demo.mjs <aura-demo.apk>
import { expectCursor, expectInside, expectScreenshots, finish, flow, pickPhoto, prepare, result, typeCode } from './phone.mjs';

try {
  await prepare(process.argv[2]);
  const steps = async () => {
    if (!await flow('demo')) return;
    if (!await flow('01-sign-up', { EMAIL: 'maya@example.invalid' })) return;
    const signedIn = await typeCode('123456');
    if (!signedIn.ok) return;
    await expectCursor('Day', signedIn.touched);
    expectScreenshots(true, 'the birth date');
    if (!await flow('02-birth-date')) return;
    await expectCursor('First name');
    if (!await flow('02b-name-to-photos')) return;
    await pickPhoto();
    if (!await flow('demo-2-room')) return;
    expectInside('the room');
    expectScreenshots(false, 'the room');
    if (!await flow('demo-3-chat')) return;
    expectInside('the chat');
  };
  await steps();
} catch (e) {
  result(false, e.message);
} finally {
  process.exitCode = (await finish()) ? 1 : 0;
}
process.exit();
