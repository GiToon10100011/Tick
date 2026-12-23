import AsyncStorage from '@react-native-async-storage/async-storage';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import type { Op } from '@/data/types';
import { confirm } from '@/ui/confirm';

import { useAuth } from '../authStore';
import { requestSignOut } from '../requestSignOut';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/ui/confirm', () => ({ confirm: jest.fn() }));

const mockAuth = { check: jest.fn(), signIn: jest.fn(), signUp: jest.fn(), signOut: jest.fn() };
jest.mock('../authClient', () => ({ getAuth: () => mockAuth }));

const u1 = { userId: 'u1', email: 'a@example.com' };
const u2 = { userId: 'u2', email: 'b@example.com' };
const session = (user: typeof u1 | null) => ({ reachable: true, user });
const unreachable = { reachable: false, user: null };

const auth = () => useAuth.getState();
const state = () => {
  const { userId, email, ready, needsLogin } = auth();
  return { userId, email, ready, needsLogin };
};
const opened = { ...u1, ready: true, needsLogin: false };
const remembered = () => AsyncStorage.getItem('tick:lastUserId');
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
/** 답이 언제 올지 테스트가 정하는 요청 */
function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(async () => {
  // resetAllMocks는 AsyncStorage 가짜의 구현까지 지운다
  for (const mock of [...Object.values(mockAuth), jest.mocked(confirm)]) mock.mockReset();
  await AsyncStorage.clear();
  useAuth.setState(useAuth.getInitialState(), true);
  useData.setState({ ops: [] });
});

async function signIn(user = u1) {
  mockAuth.signIn.mockResolvedValueOnce(user);
  await auth().signIn(user.email, 'password1');
}
/** 앱을 껐다 켠다. 기기에 저장한 것만 남는다. */
async function restart(check: Promise<unknown>) {
  useAuth.setState(useAuth.getInitialState(), true);
  mockAuth.check.mockReturnValueOnce(check);
  const restoring = auth().restore();
  await settle();
  return restoring;
}

describe('앱을 열 때', () => {
  test('마지막 사용자가 있으면 서버의 답을 기다리지 않고 연다', async () => {
    await signIn();
    void restart(new Promise(() => {}));
    await settle();

    expect(state()).toEqual(opened);
  });

  test('서버에 닿지 못하면 로그인하라고 하지 않는다', async () => {
    await signIn();
    await restart(Promise.resolve(unreachable));

    expect(state()).toEqual(opened);
  });

  test('서버가 세션이 없다고 하면 목록은 두고 다시 로그인하라고 알린다', async () => {
    await signIn();
    await restart(Promise.resolve(session(null)));

    expect(state()).toEqual({ ...opened, needsLogin: true });
  });

  test('처음이면 서버의 답이 올 때까지 기다렸다가 로그인 화면으로 간다', async () => {
    const check = pending<unknown>();
    mockAuth.check.mockReturnValueOnce(check.promise);
    const restoring = auth().restore();
    await settle();
    expect(auth().ready).toBe(false);

    check.resolve(session(null));
    await restoring;
    expect(state()).toEqual({ userId: null, email: null, ready: true, needsLogin: false });
  });

  test('열자마자 로그아웃했으면 늦게 온 세션 답으로 다시 열지 않는다', async () => {
    await signIn();
    const check = pending<ReturnType<typeof session>>();
    const restoring = restart(check.promise);
    await settle();
    await auth().signOut();
    check.resolve(session(u1));
    await restoring;

    expect(auth().userId).toBeNull();
    expect(await remembered()).toBeNull();
  });

  test('기록이 없어도 세션이 살아 있으면 열고 기억한다', async () => {
    await restart(Promise.resolve(session(u1)));

    expect(state()).toEqual(opened);
    await expect(remembered()).resolves.toBe('u1');
  });
});

describe('로그인', () => {
  test('로그인하면 열고 기억한다', async () => {
    await signIn();

    expect(mockAuth.signIn).toHaveBeenCalledWith('a@example.com', 'password1');
    expect(state()).toEqual(opened);
    await expect(remembered()).resolves.toBe('u1');
  });

  test('가입해도 바로 열린다', async () => {
    mockAuth.signUp.mockResolvedValueOnce(u1);
    await auth().signUp('a@example.com', 'password1');

    expect(state()).toEqual(opened);
  });

  test('실패하면 이유를 넘기고 상태는 그대로다', async () => {
    mockAuth.signIn.mockRejectedValueOnce(new Error('이메일 또는 비밀번호가 맞지 않아요'));

    await expect(auth().signIn('a@example.com', 'x')).rejects.toThrow('이메일 또는 비밀번호가 맞지 않아요');
    expect(auth().userId).toBeNull();
    await expect(remembered()).resolves.toBeNull();
  });
});

describe('로그아웃', () => {
  test('성공하면 닫고 마지막 사용자를 잊는다', async () => {
    await signIn();
    await auth().signOut();

    expect(state()).toEqual({ userId: null, email: null, ready: true, needsLogin: false });
    await expect(remembered()).resolves.toBeNull();
  });

  test('실패하면 아무것도 바꾸지 않는다', async () => {
    await signIn();
    mockAuth.signOut.mockRejectedValueOnce(new Error('인터넷 연결을 확인해 주세요'));

    await expect(auth().signOut()).rejects.toThrow('인터넷 연결을 확인해 주세요');
    expect(state()).toEqual(opened);
    await expect(remembered()).resolves.toBe('u1');
  });

  test('로그아웃하기 전에 보낸 세션 확인이 늦게 와도 다시 로그인되지 않는다', async () => {
    await signIn();
    const check = pending<unknown>();
    mockAuth.check.mockReturnValueOnce(check.promise);
    const checking = auth().recheck();
    await auth().signOut();

    check.resolve(session(u1));
    await checking;
    expect(auth().userId).toBeNull();
    await expect(remembered()).resolves.toBeNull();
  });
});

describe('서버가 401로 답했을 때', () => {
  const recheck = async (answer: unknown) => {
    mockAuth.check.mockResolvedValueOnce(answer);
    await auth().recheck();
  };

  test.each([
    ['세션이 없으면', session(null)],
    ['다른 사용자의 세션이면', session(u2)],
  ])('%s 목록은 두고 다시 로그인하라고 알린다', async (_when, answer) => {
    await signIn();
    await recheck(answer);

    expect(state()).toEqual({ ...opened, needsLogin: true });
    await expect(remembered()).resolves.toBe('u1');
  });

  test.each([
    ['서버에 닿지 못하면', unreachable],
    ['세션이 멀쩡하면', session(u1)],
  ])('%s 그대로 둔다', async (_when, answer) => {
    await signIn();
    await recheck(answer);

    expect(state()).toEqual(opened);
  });

  test('세션이 되살아났으면 안내를 지운다', async () => {
    await signIn();
    await recheck(session(null));
    await recheck(session(u1));

    expect(state()).toEqual(opened);
  });

  test('다시 로그인한 뒤에 늦게 온 옛 답으로 로그인이 풀렸다고 하지 않는다', async () => {
    await signIn();
    const check = pending<ReturnType<typeof session>>();
    mockAuth.check.mockReturnValueOnce(check.promise);
    const rechecking = auth().recheck();
    await signIn();
    check.resolve(session(null));
    await rechecking;

    expect(state()).toEqual(opened);
  });

  test('여러 요청이 함께 401을 받아도 한 번만 확인한다', async () => {
    await signIn();
    mockAuth.check.mockResolvedValue(session(null));
    await Promise.all([auth().recheck(), auth().recheck(), auth().recheck()]);

    expect(mockAuth.check).toHaveBeenCalledTimes(1);
  });
});

describe('로그아웃 버튼', () => {
  const op = (id: string): Op => ({ opId: id, table: 'todos', id, type: 'delete' });

  test('보내지 못한 변경이 없으면 묻지 않고 로그아웃한다', async () => {
    await signIn();
    await requestSignOut();

    expect(confirm).not.toHaveBeenCalled();
    expect(auth().userId).toBeNull();
  });

  test('로그아웃하면 이 기기에 남은 목록을 지우고, 실패하면 그대로 둔다', async () => {
    const list = JSON.stringify({ base: { items: [], categories: [] }, ops: [] });
    await AsyncStorage.setItem('tick:data:u1', list);
    await signIn();

    mockAuth.signOut.mockRejectedValueOnce(new Error('인터넷 연결을 확인해 주세요'));
    await expect(requestSignOut()).rejects.toThrow('인터넷 연결을 확인해 주세요');
    expect(await AsyncStorage.getItem('tick:data:u1')).toBe(list);

    await requestSignOut();
    expect(await AsyncStorage.getItem('tick:data:u1')).toBeNull();
  });

  test('로그아웃하면 쓰던 글도 지우고, 실패하면 남긴다', async () => {
    await signIn();
    useUi.getState().setDraft('비밀 메모');

    mockAuth.signOut.mockRejectedValueOnce(new Error('인터넷 연결을 확인해 주세요'));
    await expect(requestSignOut()).rejects.toThrow('인터넷 연결을 확인해 주세요');
    expect(useUi.getState().draft).toBe('비밀 메모');

    await requestSignOut();
    expect(useUi.getState().draft).toBe('');
  });

  test('보내지 못한 변경이 있으면 몇 개인지 알리고, 취소하면 로그아웃하지 않는다', async () => {
    await signIn();
    useData.setState({ ops: [op('1'), op('2')] });
    jest.mocked(confirm).mockResolvedValueOnce(false);
    await requestSignOut();

    expect(jest.mocked(confirm).mock.calls[0]?.[0]).toMatchObject({
      message:
        '아직 동기화하지 못한 변경 2개가 있어요. 이 기기에 보관되며 다시 로그인하면 이어서 동기화합니다.',
    });
    expect(auth().userId).toBe('u1');

    jest.mocked(confirm).mockResolvedValueOnce(true);
    await requestSignOut();
    expect(auth().userId).toBeNull();
  });
});
