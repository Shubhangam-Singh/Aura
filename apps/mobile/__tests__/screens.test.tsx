import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { OfflineError, type Api } from '../src/lib/api';
import { ApiProvider } from '../src/lib/context';
import { demoApi, DEMO_CODE, readyMe } from '../src/lib/demoApi';
import { SignIn } from '../src/features/auth/SignIn';
import { Inbox } from '../src/features/compliments/Inbox';
import { Chat } from '../src/features/chat/Chat';
import { Home } from '../src/features/room/Home';
import { Join } from '../src/features/room/Join';
import { Person } from '../src/features/room/Person';


const params = useLocalSearchParams as jest.Mock;
const clients: QueryClient[] = [];
afterEach(() => {
  clients.splice(0).forEach((c) => c.clear());
  params.mockReturnValue({});
  jest.clearAllMocks();
});

async function show(ui: ReactElement, api: Api) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  await render(
    <QueryClientProvider client={client}>
      <ApiProvider api={api}>{ui}</ApiProvider>
    </QueryClientProvider>,
  );
}
const member = (patch: Partial<Api> = {}, people = 12): Api => ({ ...demoApi({ signedIn: true, me: readyMe(), people }), ...patch });

test('sign in validates the email before sending anything', async () => {
  const sendCode = jest.fn(async () => ({ ok: true as const }));
  await show(<SignIn />, { ...demoApi(), sendCode });
  await fireEvent.changeText(screen.getByLabelText('Email'), 'nope');
  await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
  expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
  expect(sendCode).not.toHaveBeenCalled();
});

test('inbox: empty states', async () => {
  await show(<Inbox />, member());
  expect(await screen.findByText('No compliments waiting.')).toBeTruthy();
  expect(screen.getByText('No chats yet')).toBeTruthy();
});

test('inbox: offline says so and offers a retry', async () => {
  const offline = async () => {
    throw new OfflineError();
  };
  await show(<Inbox />, member({ inboxCompliments: offline, matches: offline }));
  expect(await screen.findAllByText('No connection')).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(2);
});

test('home: not in a room offers scan and code entry', async () => {
  await show(<Home />, member());
  expect(await screen.findByRole('button', { name: 'Scan to join' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Enter code instead' })).toBeTruthy();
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
  await fireEvent.press(screen.getByRole('radio', { name: /^Quiet/ }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Show my photo' }));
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
  expect(await screen.findByText('This person is no longer in the room.')).toBeTruthy();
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
  expect(await screen.findByText('This chat has ended.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
  expect(router.back).toHaveBeenCalled();
});
