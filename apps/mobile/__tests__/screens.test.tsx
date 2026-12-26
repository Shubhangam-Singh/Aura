import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { BackHandler, Linking, Platform } from 'react-native';
import { Safety } from '../src/features/safety/Safety';
import { Onboarding } from '../src/features/onboarding/Onboarding';
import { Edit } from '../src/features/settings/Edit';
import { Me } from '../src/features/settings/Me';
import { Account } from '../src/features/settings/Account';
import { MESSAGE_PAGE, OfflineError, type Api } from '../src/lib/api';
import { ApiProvider } from '../src/lib/context';
import { demoApi, DEMO_CODE, readyMe } from '../src/demo/demoApi';
import { loadJoinDefaults, rememberJoin } from '../src/lib/prefs';
import { newQueryClient } from '../src/lib/queries';
import { SignIn } from '../src/features/auth/SignIn';
import { Inbox } from '../src/features/compliments/Inbox';
import { Chat } from '../src/features/chat/Chat';
import { Home } from '../src/features/room/Home';
import { Compose } from '../src/features/compliments/Compose';
import { Join } from '../src/features/room/Join';
import { Person } from '../src/features/room/Person';


const params = useLocalSearchParams as jest.Mock;
let emailDomain = '';
const clients: QueryClient[] = [];
afterEach(() => {
  onlineManager.setOnline(true);
  clients.splice(0).forEach((c) => c.clear());
  params.mockReturnValue({});
  jest.clearAllMocks();
});

async function show(ui: ReactElement, api: Api, client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })) {
  clients.push(client);
  await render(
    <QueryClientProvider client={client}>
      <ApiProvider api={api} emailDomain={emailDomain} onUserChange={() => client.clear()}>{ui}</ApiProvider>
    </QueryClientProvider>,
  );
  return client;
}
const member = (patch: Partial<Api> = {}, people = 12): Api => ({ ...demoApi({ signedIn: true, me: readyMe(), people }), ...patch });

test('sign in validates the email before sending anything', async () => {
  const sendCode = jest.fn(async () => ({ ok: true as const }));
  await show(<SignIn />, { ...demoApi(), sendCode });
  const button = () => screen.getByRole('button', { name: 'Send me a code' });
  expect(screen.getByText('Enter your email.')).toBeTruthy();
  expect(button().props.accessibilityState.disabled).toBe(true);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'nope');
  expect(screen.getByText('Enter a whole email address.')).toBeTruthy();
  await fireEvent.press(button());
  expect(sendCode).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@college.test');
  expect(button().props.accessibilityState.disabled).toBe(false);
});

test('inbox: empty states', async () => {
  await show(<Inbox />, member());
  expect(await screen.findByText('Quiet so far')).toBeTruthy();
  expect(screen.getByText(/Compliments you receive land here/)).toBeTruthy();
});

test('inbox: offline says so and offers a retry', async () => {
  const offline = async () => {
    throw new OfflineError();
  };
  await show(<Inbox />, member({ inboxCompliments: offline, matches: offline }));
  expect(await screen.findByText('No connection')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
});

test('inbox: when only the compliments fail, the chats are still there', async () => {
  const api = member();
  await matched(api);
  await show(<Inbox />, { ...api, inboxCompliments: async () => { throw new OfflineError(); } });
  expect(await screen.findByRole('button', { name: /Could not load your compliments/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Chat with/ })).toBeTruthy();
});

test('home: not in a room offers scan and code entry', async () => {
  await show(<Home />, member());
  expect(await screen.findByRole('button', { name: 'Scan to join' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Type the code' })).toBeTruthy();
});

test('room: a small room says it is filling up, and Leave works at once', async () => {
  const api = member({}, 3);
  await api.joinEvent('t', 'open', 'photo');
  await show(<Home />, api);
  expect(await screen.findByText('The room is just filling up')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Leave' }));
  expect(await screen.findByRole('button', { name: 'Scan to join' })).toBeTruthy();
  expect(await api.mySession()).toBeNull();
});

test('join: nothing is preselected the first time', async () => {
  params.mockReturnValue({ code: DEMO_CODE });
  const api = member();
  const joinEvent = jest.spyOn(api, 'joinEvent');
  await show(<Join />, api);
  const join = await screen.findByRole('button', { name: 'Join' });
  expect(join.props.accessibilityState).toMatchObject({ disabled: true });
  for (const radio of screen.getAllByRole('radio')) expect(radio.props.accessibilityState).toMatchObject({ checked: false });
  await fireEvent.press(screen.getByRole('radio', { name: /^Quiet/ }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Show my photo/ }));
  expect(screen.getByText(/Only people you compliment can see you, until/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
  await waitFor(() => expect(joinEvent).toHaveBeenCalledWith('t', 'quiet', 'photo'));
});

test('join: the last choice is remembered, and "Ask me each time" lasts for every event after it', async () => {
  params.mockReturnValue({ code: DEMO_CODE });
  const chosen = () => screen.getAllByRole('radio').filter((r) => r.props.accessibilityState.checked).map((r) => r.props.accessibilityLabel);
  const joinAs = async (visibility: RegExp) => {
    await fireEvent.press(screen.getByRole('radio', { name: visibility }));
    await fireEvent.press(screen.getByRole('radio', { name: /^Show my photo/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
    await waitFor(() => expect(router.dismissTo).toHaveBeenCalledWith('/home'));
    jest.mocked(router.dismissTo).mockClear();
  };
  // The first event, then the second: filled in.
  await show(<Join />, member());
  await screen.findByRole('button', { name: 'Join' });
  await joinAs(/^Open/);
  await show(<Join />, member());
  await screen.findByRole('button', { name: 'Join' });
  await waitFor(() => expect(chosen()).toHaveLength(2));
  // They ask to be asked.
  await show(<Me />, member());
  await fireEvent.press(await screen.findByRole('button', { name: /^When I join a room/ }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Ask me each time' }));
  // The next event, and the one after that: nothing is filled in.
  for (const visibility of [/^Quiet/, /^Open/]) {
    await show(<Join />, member());
    await screen.findByRole('button', { name: 'Join' });
    await act(async () => {}); // what was saved has been read
    expect(chosen()).toEqual([]);
    await joinAs(visibility);
  }
});

test('me: a tab kept in memory shows what the last join saved, and changing one thing keeps the other', async () => {
  const focused = jest.spyOn(jest.requireMock<{ useIsFocused: () => boolean }>('expo-router'), 'useIsFocused');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const api = member();
  const row = (name: RegExp) => screen.findByRole('button', { name });
  const look = async (inFront: boolean) => {
    focused.mockReturnValue(inFront);
    await screen.rerender(<QueryClientProvider client={client}><ApiProvider api={api} emailDomain="" onUserChange={() => client.clear()}><Me /></ApiProvider></QueryClientProvider>);
  };
  await AsyncStorage.clear();
  focused.mockReturnValue(true);
  await show(<Me />, api, client);
  await row(/^When I join a room\. Last choice/);
  // They leave the tab, and join a room as Quiet, with the aura only.
  await look(false);
  await rememberJoin('me', { visibility: 'quiet', photo: 'aura' });
  await look(true);
  await fireEvent.press(await row(/^When I join a room\. Quiet, aura only/));
  // Now only what people see is changed. Quiet must stay Quiet.
  await fireEvent.press(screen.getByRole('radio', { name: 'Show my photo' }));
  expect(await loadJoinDefaults('me')).toMatchObject({ visibility: 'quiet', photo: 'photo' });
  focused.mockRestore();
});

test('join: a bad code explains itself', async () => {
  params.mockReturnValue({ code: 'ABCDEFGHJK' });
  await show(<Join />, member());
  expect(await screen.findByText('That code did not work')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Scan again' })).toBeTruthy();
});

test('a person who left shows a clear message', async () => {
  params.mockReturnValue({ id: 'nobody' });
  const api = member();
  await api.joinEvent('t', 'open', 'photo');
  await show(<Person />, api);
  expect(await screen.findByText('This person is not in the room any more.')).toBeTruthy();
});

test('block is two taps from a profile', async () => {
  params.mockReturnValue({ id: 'demo-1' });
  const api = member();
  const block = jest.spyOn(api, 'block');
  await api.joinEvent('t', 'open', 'photo');
  await show(<Person />, api);
  await fireEvent.press(await screen.findByRole('button', { name: 'Block, report and more for Kabir' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Block Kabir' }));
  await waitFor(() => expect(block).toHaveBeenCalledWith('demo-1'));
});

test('chat: a failed message can be retried with the same id', async () => {
  params.mockReturnValue({ id: 'match-demo-2' });
  const api = member();
  await api.joinEvent('t', 'open', 'photo');
  await api.sendCompliment('demo-2', 1);
  const [waiting] = await api.inboxCompliments();
  await api.respond(waiting!.id, true);
  const [m] = await api.matches();
  params.mockReturnValue({ id: m!.match_id });
  const real = api.sendMessage.bind(api);
  const ids: string[] = [];
  let online = false;
  api.sendMessage = async (match, id, body) => {
    ids.push(id);
    if (!online) throw new OfflineError();
    return real(match, id, body);
  };
  await show(<Chat />, api);
  await fireEvent.changeText(await screen.findByLabelText('Message'), 'hello');
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
  const retry = await screen.findByRole('button', { name: /Not sent/ });
  online = true;
  await act(async () => void (await fireEvent.press(retry)));
  await waitFor(() => expect(screen.queryByRole('button', { name: /Not sent/ })).toBeNull());
  expect(new Set(ids).size).toBe(1);
  expect(await api.messages(m!.match_id)).toHaveLength(1);
});

test('chat: an ended chat says so', async () => {
  params.mockReturnValue({ id: 'gone' });
  await show(<Chat />, member());
  expect(await screen.findByText('This chat has ended')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
  expect(router.back).toHaveBeenCalled();
});

test('one account never sees what was loaded for another', async () => {
  const api = member();
  const client = await show(<></>, api);
  await act(async () => void (await api.userId()));
  client.setQueryData(['inbox'], ['private']);
  client.setQueryData(['messages', 'm'], ['private']);
  await act(async () => void (await api.signOut()));
  expect(client.getQueryData(['inbox'])).toBeUndefined();
  expect(client.getQueryData(['messages', 'm'])).toBeUndefined();
});

test('signing out leaves the room', async () => {
  const api = member();
  await api.joinEvent('t', 'open', 'photo');
  await api.signOut();
  expect(await api.mySession()).toBeNull();
});

test('choosing Quiet and then Aura only stays Quiet', async () => {
  const api = member();
  await api.joinEvent('t', 'open', 'photo');
  const real = api.updateSession.bind(api);
  const calls: string[] = [];
  api.updateSession = async (v, p) => {
    calls.push(`${v}/${p}`);
    await new Promise((r) => setTimeout(r, 30));
    return real(v, p);
  };
  await show(<Home />, api);
  await fireEvent.press(await screen.findByRole('button', { name: 'You are Open. Change how you appear.' }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Quiet/ }));
  await waitFor(() => expect(screen.getByRole('radio', { name: /^Aura only/ }).props.accessibilityState.disabled).toBe(false));
  await fireEvent.press(screen.getByRole('radio', { name: /^Aura only/ }));
  await waitFor(async () => expect(await api.mySession()).toMatchObject({ visibility: 'quiet', photo_mode: 'aura' }));
  expect(calls.at(-1)).toBe('quiet/aura');
});

test('with the phone offline a screen says so instead of spinning', async () => {
  onlineManager.setOnline(false);
  const offline = async () => {
    throw new OfflineError();
  };
  const client = newQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  clients.push(client);
  await show(<Inbox />, member({ inboxCompliments: offline, matches: offline }), client);
  expect(await screen.findByText('No connection')).toBeTruthy();
  onlineManager.setOnline(true);
});

async function matched(api: Api) {
  await api.joinEvent('t', 'open', 'photo');
  await api.sendCompliment('demo-2', 1);
  const [waiting] = await api.inboxCompliments();
  await api.respond(waiting!.id, true);
  return (await api.matches())[0]!.match_id;
}

test('chat: a sent message stays visible when the refresh afterwards fails', async () => {
  const api = member();
  const id = await matched(api);
  params.mockReturnValue({ id });
  const load = api.messages.bind(api);
  let broken = false;
  api.messages = async (m) => {
    if (broken) throw new OfflineError();
    return load(m);
  };
  await show(<Chat />, api);
  await fireEvent.changeText(await screen.findByLabelText('Message'), 'do not vanish');
  broken = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('do not vanish')).toBeTruthy();
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.getByText('do not vanish')).toBeTruthy();
});

test('chat: an unsent message is still there after leaving and coming back', async () => {
  const api = member();
  const id = await matched(api);
  params.mockReturnValue({ id });
  api.sendMessage = async () => {
    throw new OfflineError();
  };
  await show(<Chat />, api);
  await fireEvent.changeText(await screen.findByLabelText('Message'), 'keep me');
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
  await screen.findByRole('button', { name: /Not sent/ });
  await screen.unmount();
  await show(<Chat />, api);
  expect(await screen.findByText('keep me')).toBeTruthy();
});

test('room: no promise of a notification that cannot be sent', async () => {
  const api = member({}, 3);
  const watch = jest.spyOn(api, 'watchRoom');
  await api.joinEvent('t', 'open', 'photo');
  await show(<Home />, api);
  await fireEvent.press(await screen.findByRole('button', { name: 'Tell me when more join' }));
  expect(await screen.findByText('New people appear here by themselves.')).toBeTruthy();
  expect(screen.queryByText(/let you know/)).toBeNull();
  expect(watch).not.toHaveBeenCalled();
});

test('safety centre: emergency opens the dialler, and nothing is dialled by itself', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await show(<Safety />, member());
  expect(await screen.findByText('You have not blocked anyone.')).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: /^Call 112, emergency/ }));
  expect(open).toHaveBeenCalledWith('tel:112');
});

test('a switch to Quiet that fails does not claim to be Quiet', async () => {
  const api = member();
  await api.joinEvent('t', 'open', 'photo');
  const before = api.mySession.bind(api);
  let offline = false;
  api.mySession = async () => {
    if (offline) throw new OfflineError();
    return before();
  };
  api.updateSession = async () => {
    offline = true;
    throw new OfflineError();
  };
  await show(<Home />, api);
  await fireEvent.press(await screen.findByRole('button', { name: 'You are Open. Change how you appear.' }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Quiet/ }));
  await waitFor(() => expect(screen.getByRole('radio', { name: /^Open/ }).props.accessibilityState.checked).toBe(true));
  expect(screen.getByRole('button', { name: 'You are Open. Change how you appear.' })).toBeTruthy();
});

test('chat: opening a chat marks it read once, not on every redraw', async () => {
  const api = member();
  const id = await matched(api);
  params.mockReturnValue({ id });
  const read = jest.spyOn(api, 'markRead');
  await show(<Chat />, api);
  await screen.findByLabelText('Message');
  await fireEvent.changeText(screen.getByLabelText('Message'), 'typing');
  await fireEvent.changeText(screen.getByLabelText('Message'), 'typing more');
  await new Promise((r) => setTimeout(r, 100));
  expect(read.mock.calls.length).toBeLessThanOrEqual(2);
});

test('sign in says early that events are only for the college', async () => {
  emailDomain = 'college.test';
  const sendCode = jest.fn(async () => ({ ok: true as const }));
  await show(<SignIn />, { ...demoApi(), sendCode });
  await fireEvent.changeText(screen.getByLabelText('Email'), 'me@gmail.com');
  expect(screen.getByText('Events are only open to @college.test addresses.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
  expect(sendCode).not.toHaveBeenCalled();
  // A moderator, or someone who wants their data, still gets in.
  await fireEvent.press(screen.getByRole('button', { name: 'I already have an account' }));
  expect(sendCode).toHaveBeenCalledWith('me@gmail.com');
  emailDomain = '';
});

/** Each new step ignores taps for a moment, so a double tap cannot act twice. */
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 400))));
const press = (name: string | RegExp, role: 'button' | 'radio' = 'button') => fireEvent.press(screen.getByRole(role, { name }));
async function bornOn(year: string) {
  await screen.findByText('When were you born?');
  await settle();
  await fireEvent.changeText(screen.getByLabelText('Day'), '5');
  await fireEvent.changeText(screen.getByLabelText('Month'), '3');
  await fireEvent.changeText(screen.getByLabelText('Year'), year);
}

test('onboarding: Back keeps what was entered, and the birth date is locked', async () => {
  const api = demoApi({ signedIn: true });
  await show(<Onboarding />, api);
  await bornOn('2003');
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  await press('Continue');
  await press(/^Yes, I am/);
  await fireEvent.changeText(await screen.findByLabelText('First name'), 'Asha');
  await settle();
  await press('Continue');
  await screen.findByRole('radio', { name: 'Woman' });
  await settle();
  await press('Woman', 'radio');
  await press('Back');
  expect((await screen.findByLabelText('First name')).props.value).toBe('Asha');
  await settle();
  await press('Back');
  expect(await screen.findByText(/cannot be changed here/)).toBeTruthy();
  await settle();
  await press('Continue');
  await screen.findByLabelText('First name');
  await settle();
  await press('Continue');
  // The half finished step still has its choice.
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Woman' }).props.accessibilityState.checked).toBe(true));
  await settle();
  await press('More');
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
});

test('onboarding: a double tap on Continue never locks a birth date', async () => {
  const api = demoApi({ signedIn: true });
  const save = jest.spyOn(api, 'setBirthDate');
  await show(<Onboarding />, api);
  await bornOn('2012');
  const button = screen.getByRole('button', { name: 'Continue' });
  await fireEvent.press(button);
  await fireEvent.press(button);
  expect(save).not.toHaveBeenCalled();
  await press('Change the date');
  expect(screen.getByLabelText('Year').props.value).toBe('2012');
  expect(save).not.toHaveBeenCalled();
});

test('onboarding: the second half of a double tap does not skip a step, and Back during a save is kept', async () => {
  const api = demoApi({ signedIn: true, me: { ...readyMe(), state: 'onboarding', gender: null, show_me: [] } });
  await show(<Onboarding />, api);
  await screen.findByRole('radio', { name: 'Woman' });
  await settle();
  await press('Back');
  await screen.findByText('Your first name');
  await settle();
  await press('Back');
  await screen.findByText(/cannot be changed here/);
  await settle();
  await press('Continue');
  await screen.findByText('Your first name');
  await press('Continue'); // the same finger, still tapping
  await settle();
  expect(screen.getByText('Your first name')).toBeTruthy();
  // Going back while something is being saved: the answer arriving must not push them forward.
  let finish = () => undefined as void;
  const real = api.updateProfile.bind(api);
  api.updateProfile = async (patch) => {
    await new Promise<void>((r) => { finish = r; });
    return real(patch);
  };
  if (screen.queryByRole('button', { name: 'Continue' })) await press('Continue');
  await press('Back');
  await screen.findByText('When were you born?');
  await act(async () => { finish(); await new Promise((r) => setTimeout(r, 50)); });
  expect(screen.getByText('When were you born?')).toBeTruthy();
});

test('onboarding: the phone’s own Back button goes one step back', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  const listeners = new Set<() => boolean>();
  const add = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => {
    const mine = fn as () => boolean;
    listeners.add(mine);
    return { remove: () => void listeners.delete(mine) };
  });
  await show(<Onboarding />, demoApi({ signedIn: true, me: { ...readyMe(), state: 'onboarding', gender: null, show_me: [] } }));
  await screen.findByText('You and who you see');
  await act(async () => expect([...listeners].at(-1)!()).toBe(true));
  expect(await screen.findByText('Your first name')).toBeTruthy();
  add.mockRestore();
  os.restore();
});

test('sign in: six digits are enough, and a code already sent can still be used', async () => {
  const api = demoApi();
  const verify = jest.spyOn(api, 'verifyCode');
  await show(<SignIn />, api);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@college.test');
  await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
  await screen.findByText('Check your email');
  await fireEvent.press(screen.getByRole('link', { name: 'Change the email address' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'I already have a code' }));
  await fireEvent.changeText(await screen.findByLabelText('Code'), '12345');
  expect(verify).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Code'), '123456');
  await waitFor(() => expect(verify).toHaveBeenCalledWith('a@college.test', '123456'));
});

test('chat: scrolling to the top brings older messages', async () => {
  const api = member();
  const id = await matched(api);
  params.mockReturnValue({ id });
  const line = (n: number) => ({ id: `m${n}`, client_id: `m${n}`, sender_id: 'demo-2', body: `line ${n}`, created_at: new Date(1e12 + n * 1000).toISOString() });
  const asked: (string | undefined)[] = [];
  api.messages = async (_m, before) => {
    asked.push(before);
    return before ? [line(1), line(2)] : Array.from({ length: MESSAGE_PAGE }, (_, i) => line(i + 3));
  };
  await show(<Chat />, api);
  const newest = await screen.findByText(`line ${MESSAGE_PAGE + 2}`);
  await fireEvent(newest, 'endReached', { distanceFromEnd: 0 });
  await waitFor(() => expect(asked).toContain(line(3).created_at));
});

test('a suspended person can still download their data', async () => {
  const api = demoApi({ signedIn: true, me: { ...readyMe(), state: 'suspended' } });
  const exportData = jest.spyOn(api, 'exportData');
  await show(<Account />, api);
  await fireEvent.press(await screen.findByRole('button', { name: 'Download my data' }));
  await waitFor(() => expect(exportData).toHaveBeenCalled());
});

test('edit: leaving with unsaved changes asks first, whichever way they leave', async () => {
  const leave = (global as unknown as { mockLeave: { try: () => void; dispatch: jest.Mock } }).mockLeave;
  const api = member();
  const update = jest.spyOn(api, 'updateProfile');
  await show(<Edit />, api);
  expect((await screen.findByLabelText('First name')).props.editable).toBe(false);
  expect(screen.getByText('Nothing to save yet.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Bio'), 'New words');
  await act(async () => leave.try());
  expect(leave.dispatch).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
  await act(async () => leave.try());
  await fireEvent.press(screen.getByRole('button', { name: 'Leave without saving' }));
  expect(leave.dispatch).toHaveBeenCalledWith('GO_BACK');
  leave.dispatch.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({ bio: 'New words' })));
  await screen.findByText('Nothing to save yet.');
  await act(async () => leave.try());
  expect(leave.dispatch).toHaveBeenCalled();
});

test('join: when only the answer is lost, the app still knows they are in the room', async () => {
  params.mockReturnValue({ code: DEMO_CODE });
  const api = member();
  const real = api.joinEvent.bind(api);
  api.joinEvent = async (...a) => { await real(...a); throw new OfflineError(); };
  await show(<Join />, api);
  await fireEvent.press(await screen.findByRole('radio', { name: /^Open/ }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Show my photo/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
  await waitFor(() => expect(router.dismissTo).toHaveBeenCalledWith('/home'));
});

test('join: with no answer at all, Home does not claim that nobody can see them', async () => {
  params.mockReturnValue({ code: DEMO_CODE });
  const api = member();
  const real = api.joinEvent.bind(api);
  const session = api.mySession.bind(api);
  let offline = false;
  api.joinEvent = async (...a) => { await real(...a); offline = true; throw new OfflineError(); };
  api.mySession = async () => { if (offline) throw new OfflineError(); return session(); };
  // Home stays underneath, as it does in the app.
  await show(<><Home /><Join /></>, api);
  expect(await screen.findByText('You are ready')).toBeTruthy();
  await fireEvent.press(await screen.findByRole('radio', { name: /^Open/ }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Show my photo/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
  expect(await screen.findByText('Checking if you are in the room')).toBeTruthy();
  expect(screen.getByText(/people there can already see you/)).toBeTruthy();
  expect(screen.queryByText(/nobody can see you/)).toBeNull();
});

test('home: a room that ended by itself says so, leaving on purpose does not', async () => {
  const api = member();
  await api.joinEvent('t', 'open', 'photo');
  const client = await show(<Home />, api);
  await screen.findByRole('button', { name: 'Leave' });
  await act(async () => { client.setQueryData(['session'], null); });
  expect(await screen.findByText('Your time in Demo Fest is up')).toBeTruthy();
  expect(screen.getByText(/no longer visible to anyone/)).toBeTruthy();
  await act(async () => { client.setQueryData(['session'], await api.mySession()); });
  await fireEvent.press(await screen.findByRole('button', { name: 'Leave' }));
  expect(await screen.findByText('You are ready')).toBeTruthy();
});

test('compliment: a refusal offers the way back, in words that give no reason', async () => {
  params.mockReturnValue({ id: 'demo-1' });
  const api = member({ sendCompliment: async () => ({ ok: false, error: 'unavailable' }) });
  await api.joinEvent('t', 'open', 'photo');
  await show(<Compose />, api);
  await fireEvent.press(await screen.findByRole('radio', { name: 'That outfit is a whole mood.' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('You cannot send Kabir a compliment right now.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to the room' }));
  expect(router.dismissTo).toHaveBeenCalledWith('/home');
});

test('chat: words that are not allowed go back into the box, and are not offered again', async () => {
  const api = member();
  params.mockReturnValue({ id: await matched(api) });
  api.sendMessage = async () => ({ ok: false, error: 'not_allowed' });
  await show(<Chat />, api);
  await fireEvent.changeText(await screen.findByLabelText('Message'), 'bad words');
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
  expect(screen.queryByText(/Tap to try again/)).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Message'), 'already writing');
  await fireEvent.press(await screen.findByRole('link', { name: 'Change it' }));
  expect(screen.getByLabelText('Message').props.value).toBe('bad words\nalready writing');
  expect(screen.queryByText(/Not sent/)).toBeNull();
});

test('me: one notification switch that shows what is really so', async () => {
  await show(<Me />, member());
  const button = await screen.findByRole('switch', { name: /Notifications/ });
  expect(button.props.accessibilityState).toMatchObject({ checked: false, disabled: true });
  expect(screen.getByText('Not available in this version of the app.')).toBeTruthy();
});

test('a profile opened without a connection does not claim the person left', async () => {
  params.mockReturnValue({ id: 'demo-1' });
  await show(<Person />, member({ mySession: async () => { throw new OfflineError(); } }));
  expect(await screen.findByText('No connection')).toBeTruthy();
  expect(screen.queryByText('No longer here')).toBeNull();
});
