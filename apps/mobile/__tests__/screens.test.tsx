import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';
import { Safety } from '../src/features/safety/Safety';
import { Onboarding } from '../src/features/onboarding/Onboarding';
import { Account } from '../src/features/settings/Account';
import { OfflineError, type Api } from '../src/lib/api';
import { ApiProvider } from '../src/lib/context';
import { demoApi, DEMO_CODE, readyMe } from '../src/demo/demoApi';
import { newQueryClient } from '../src/lib/queries';
import { SignIn } from '../src/features/auth/SignIn';
import { Inbox } from '../src/features/compliments/Inbox';
import { Chat } from '../src/features/chat/Chat';
import { Home } from '../src/features/room/Home';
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
  expect(screen.getByRole('button', { name: 'Type the code instead' })).toBeTruthy();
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

test('join: a bad code explains itself', async () => {
  params.mockReturnValue({ code: 'ABCDEFGHJK' });
  await show(<Join />, member());
  expect(await screen.findByText('That code did not work. Scan the screen again.')).toBeTruthy();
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
  await fireEvent.press(screen.getByRole('button', { name: 'Call emergency (112)' }));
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
  emailDomain = '';
});

test('onboarding: Back keeps what was entered, and the birth date is locked', async () => {
  const api = demoApi({ signedIn: true });
  await show(<Onboarding />, api);
  await screen.findByText('When were you born?');
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Day'), '5');
  await fireEvent.changeText(screen.getByLabelText('Month'), '3');
  await fireEvent.changeText(screen.getByLabelText('Year'), '2003');
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Yes, I am/ }));
  await fireEvent.changeText(await screen.findByLabelText('First name'), 'Asha');
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Woman' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  expect((await screen.findByLabelText('First name')).props.value).toBe('Asha');
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByText(/cannot be changed here/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
  // The half finished step still has its choice.
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Woman' }).props.accessibilityState.checked).toBe(true));
  await fireEvent.press(screen.getByRole('button', { name: 'More' }));
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
});

test('a suspended person can still download their data', async () => {
  const api = demoApi({ signedIn: true, me: { ...readyMe(), state: 'suspended' } });
  const exportData = jest.spyOn(api, 'exportData');
  await show(<Account />, api);
  await fireEvent.press(await screen.findByRole('button', { name: 'Download my data' }));
  await waitFor(() => expect(exportData).toHaveBeenCalled());
});
