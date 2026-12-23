import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useUi } from '@/compose/uiStore';
import { connectSync, useData } from '@/data/dataStore';

import { useAuth } from '../authStore';
import { useSession } from '../useSession';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockCheck = jest.fn();
jest.mock('../authClient', () => ({ getAuth: () => ({ check: mockCheck }) }));

const engine = { sync: jest.fn(async () => {}), start: jest.fn(), stop: jest.fn() };

beforeEach(async () => {
  engine.start.mockClear();
  mockCheck.mockReset().mockResolvedValue({ reachable: false, user: null });
  connectSync(() => engine);
  useData.getState().close();
  await AsyncStorage.clear();
  useAuth.setState(useAuth.getInitialState(), true);
});

async function start() {
  const { result } = await renderHook(() => useSession());
  await waitFor(() => expect(result.current.ready).toBe(true));
  return result;
}
const setAuth = (state: Partial<ReturnType<typeof useAuth.getState>>) =>
  act(async () => useAuth.setState(state));

test('마지막 사용자의 저장된 목록까지 연 다음 준비가 끝난다', async () => {
  await AsyncStorage.setItem('tick:lastUserId', 'u1');

  await start();

  expect(useData.getState().userId).toBe('u1');
});

test('로그인한 적이 없으면 목록을 열지 않고 준비가 끝난다', async () => {
  await start();

  expect(useData.getState().userId).toBeNull();
  expect(engine.start).not.toHaveBeenCalled();
});

test('로그아웃하면 목록을 닫는다', async () => {
  await AsyncStorage.setItem('tick:lastUserId', 'u1');
  await start();

  await setAuth({ userId: null });

  expect(useData.getState().userId).toBeNull();
});

const list = JSON.stringify({ base: { items: [], categories: [] }, ops: [] });

test('로그인이 풀린 채 다른 계정으로 들어오면 앞 계정의 목록을 지운다', async () => {
  await AsyncStorage.multiSet([['tick:lastUserId', 'u1'], ['tick:data:u1', list]]);
  await start();
  await setAuth({ needsLogin: true });

  await setAuth({ userId: 'u2', needsLogin: false });

  await waitFor(() => expect(useData.getState().userId).toBe('u2'));
  await waitFor(async () => expect(await AsyncStorage.getItem('tick:data:u1')).toBeNull());
});

test('로그인이 풀렸다가 같은 계정으로 들어오면 목록을 남긴다', async () => {
  await AsyncStorage.multiSet([['tick:lastUserId', 'u1'], ['tick:data:u1', list]]);
  await start();
  await setAuth({ needsLogin: true });

  await setAuth({ needsLogin: false });

  expect(useData.getState().userId).toBe('u1');
  expect(await AsyncStorage.getItem('tick:data:u1')).toBe(list);
});

test('같은 계정으로 다시 들어오면 쓰던 글을 남기고, 다른 계정이면 지운다', async () => {
  await AsyncStorage.setItem('tick:lastUserId', 'u1');
  await start();
  useUi.getState().setDraft('비밀 메모');
  await setAuth({ needsLogin: true });

  await setAuth({ needsLogin: false });
  expect(useUi.getState().draft).toBe('비밀 메모');

  await setAuth({ userId: 'u2' });
  expect(useUi.getState().draft).toBe('');
});

test.each([
  ['다른 계정', 'u1', ''],
  ['같은 계정', 'u2', '비밀 메모'],
])('앱을 켤 때 저장된 글이 %s의 것이면 주인에 맞게 다룬다', async (_name, owner, draft) => {
  const state = { owner, mode: 'todo', draft: '비밀 메모', filter: 'all', view: null };
  await AsyncStorage.multiSet([
    ['tick:lastUserId', 'u2'],
    ['tick:ui', JSON.stringify({ state, version: 0 })],
  ]);
  await useUi.persist.rehydrate();

  await start();

  expect(useUi.getState().draft).toBe(draft);
});

test('나중에 로그인해 목록을 여는 동안에도 준비된 상태를 유지한다', async () => {
  const session = await start();
  jest.mocked(AsyncStorage.getItem).mockReturnValueOnce(new Promise(() => {}));

  await setAuth({ userId: 'u1' });

  expect(useData.getState().userId).toBeNull();
  expect(session.current.ready).toBe(true);
});

test('저장된 목록을 읽지 못하면 알리고, 다시 시도하면 연다', async () => {
  const session = await start();
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('읽기 실패'));
  await setAuth({ userId: 'u1' });
  await waitFor(() => expect(session.current.failed).toBe(true));

  await act(async () => session.current.retry());

  await waitFor(() => expect(useData.getState().userId).toBe('u1'));
  expect(session.current.failed).toBe(false);
});

test('풀린 로그인을 다시 하면 동기화를 다시 시작한다', async () => {
  await AsyncStorage.setItem('tick:lastUserId', 'u1');
  await start();
  await setAuth({ needsLogin: true });
  engine.start.mockClear();

  await setAuth({ needsLogin: false });

  expect(engine.start).toHaveBeenCalledTimes(1);
});

/** 이 계정의 저장본 읽기만 붙잡아 둔다. */
function holdRead(userId: string) {
  const getItem = jest.mocked(AsyncStorage.getItem);
  const read = getItem.getMockImplementation()!;
  let fail!: (error: Error) => void;
  const held = new Promise<string | null>((_, reject) => (fail = reject));
  getItem.mockImplementation((key, ...rest) =>
    key === `tick:data:${userId}` ? held : read(key, ...rest),
  );
  return { fail, restore: () => getItem.mockImplementation(read) };
}

test('저장된 목록을 읽는 동안에는 준비되지 않았다', async () => {
  await AsyncStorage.setItem('tick:lastUserId', 'u1');
  const read = holdRead('u1');
  const { result } = await renderHook(() => useSession());
  await waitFor(() => expect(useAuth.getState().ready).toBe(true));

  expect(result.current.ready).toBe(false);
  read.restore();
});

test('이미 떠난 계정의 읽기 실패는 알리지 않는다', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const session = await start();
  const read = holdRead('u1');
  await setAuth({ userId: 'u1' });
  await setAuth({ userId: 'u2' });

  await act(async () => read.fail(new Error('읽기 실패')));

  expect(warn).toHaveBeenCalled();
  expect(session.current.failed).toBe(false);
  read.restore();
  warn.mockRestore();
});
