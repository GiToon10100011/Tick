import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { createAuth } from '../authClient';

// Better Auth와 Expo 플러그인은 진짜를 쓴다. 가짜는 서버(fetch)와 기기 보관함뿐이다.
jest.mock('expo-secure-store', () => {
  const saved = new Map<string, string>();
  return {
    saved,
    getItem: jest.fn((key: string) => saved.get(key) ?? null),
    getItemAsync: jest.fn(async (key: string) => saved.get(key) ?? null),
    setItem: jest.fn((key: string, value: string) => void saved.set(key, value)),
    setItemAsync: jest.fn(async (key: string, value: string) => void saved.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void saved.delete(key)),
  };
});

// 설치된 앱에는 있지만 jest에는 없는 정보. 플러그인이 여기서 앱의 scheme을 읽는다.
jest.mock('expo-constants', () => {
  const real = jest.requireActual('expo-constants');
  return {
    ...real,
    __esModule: true,
    default: {
      ...real.default,
      executionEnvironment: real.ExecutionEnvironment.Bare,
      expoConfig: require('../../../app.json').expo,
    },
  };
});

const API = 'http://api.example.com';
const user = { id: 'u1', email: 'a@example.com', name: 'a' };
const platform = Platform.OS;
const realFetch = globalThis.fetch;

type Reply = () => Response | Promise<Response>;
const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Reply => () =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const html: Reply = () =>
  new Response('<html>와이파이 로그인</html>', { status: 200, headers: { 'content-type': 'text/html' } });
const offline: Reply = () => Promise.reject(new TypeError('Network request failed'));
const signedIn = json({ token: 't', user }, 200, {
  'set-cookie': 'better-auth.session_token=abc; Path=/; Max-Age=7776000; HttpOnly',
});

const server = jest.fn();
/** 이 경로로 오는 요청에 답한다. */
const answer = (path: string, reply: Reply) =>
  server.mockImplementation(async (url: string | URL) => {
    if (!String(url).startsWith(`${API}/api/auth${path}`)) throw new Error(`예상하지 못한 요청: ${String(url)}`);
    return reply();
  });
const lastRequest = () => {
  const [, init] = server.mock.calls.at(-1) as [string, RequestInit];
  return { credentials: init.credentials, method: init.method, headers: new Headers(init.headers) };
};

beforeEach(() => {
  (SecureStore as unknown as { saved: Map<string, string> }).saved.clear();
  server.mockReset();
  jest.clearAllMocks();
  globalThis.fetch = server as unknown as typeof fetch;
  Platform.OS = 'ios';
});
afterAll(() => {
  globalThis.fetch = realFetch;
  Platform.OS = platform;
});

async function signedInAuth() {
  const auth = createAuth(API);
  answer('/sign-in/email', signedIn);
  await auth.signIn('a@example.com', 'password1');
  return auth;
}

describe('로그인과 가입', () => {
  test('로그인하면 사용자를 돌려주고, iPhone에서는 이후 요청에 세션 쿠키를 붙인다', async () => {
    const auth = createAuth(API);
    answer('/sign-in/email', signedIn);

    await expect(auth.signIn('a@example.com', 'password1')).resolves.toEqual({
      userId: 'u1',
      email: 'a@example.com',
    });
    expect((await auth.headers()).Cookie).toContain('better-auth.session_token=abc');
    expect(auth.credentials).toBe('omit');
  });

  test('웹에서는 브라우저가 쿠키를 보내므로 직접 붙이지 않는다', async () => {
    Platform.OS = 'web';
    const auth = await signedInAuth();

    expect(lastRequest().credentials).toBe('include');
    expect(auth.credentials).toBe('include');
    await expect(auth.headers()).resolves.toEqual({});
    expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
  });

  test.each([
    ['비밀번호가 틀리면', json({ code: 'INVALID_EMAIL_OR_PASSWORD' }, 401), '이메일 또는 비밀번호가 맞지 않아요'],
    ['이메일 모양이 아니면', json({ code: 'INVALID_EMAIL' }, 400), '이메일 주소를 확인해 주세요'],
    ['너무 자주 시도하면', json({ message: 'Too many requests' }, 429), '시도가 너무 많았어요. 잠시 뒤 다시 시도해 주세요'],
    ['서버가 고장이면', json({}, 500), '서버에 문제가 있어요. 잠시 뒤 다시 시도해 주세요'],
    ['인터넷이 끊겼으면', offline, '인터넷 연결을 확인해 주세요'],
    ['와이파이 로그인 화면이 대신 답하면', html, '인터넷 연결을 확인해 주세요'],
  ])('로그인할 때 %s 이유를 알려 준다', async (_when, reply, message) => {
    const auth = createAuth(API);
    answer('/sign-in/email', reply);

    await expect(auth.signIn('a@example.com', 'password1')).rejects.toThrow(message);
  });

  test.each([
    ['가입이 막혀 있으면', 'EMAIL_PASSWORD_SIGN_UP_DISABLED', '지금은 새로 가입할 수 없어요'],
    ['이미 가입한 이메일이면', 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', '이미 가입한 이메일이에요'],
    ['비밀번호가 짧으면', 'PASSWORD_TOO_SHORT', '비밀번호는 8자 이상이어야 해요'],
  ])('가입할 때 %s 이유를 알려 준다', async (_when, code, message) => {
    const auth = createAuth(API);
    answer('/sign-up/email', json({ code }, 400));

    await expect(auth.signUp('a@example.com', 'password1')).rejects.toThrow(message);
  });

  test('가입하면 바로 로그인된 사용자를 돌려준다', async () => {
    const auth = createAuth(API);
    answer('/sign-up/email', signedIn);

    await expect(auth.signUp('a@example.com', 'password1')).resolves.toEqual({
      userId: 'u1',
      email: 'a@example.com',
    });
  });
});

describe('세션 확인', () => {
  const session = json({ session: { id: 's1', userId: 'u1' }, user });

  test.each([
    ['세션이 있다', session, { reachable: true, user: { userId: 'u1', email: 'a@example.com' } }],
    ['세션이 없다', json(null), { reachable: true, user: null }],
    ['인터넷이 끊겼다', offline, { reachable: false, user: null }],
    ['서버가 고장이다', json({}, 500), { reachable: false, user: null }],
    ['와이파이 로그인 화면이 대신 답했다', html, { reachable: false, user: null }],
  ])('%s', async (_case, reply, expected) => {
    const auth = createAuth(API);
    answer('/get-session', reply);

    await expect(auth.check()).resolves.toEqual(expected);
  });
});

describe('로그아웃', () => {
  test.each([
    ['인터넷이 끊겼으면', offline, '인터넷 연결을 확인해 주세요'],
    ['서버가 고장이면', json({}, 500), '서버에 문제가 있어요. 잠시 뒤 다시 시도해 주세요'],
    ['와이파이 로그인 화면이 대신 답하면', html, '인터넷 연결을 확인해 주세요'],
  ])('%s 실패로 알리고 iPhone의 세션을 그대로 둔다', async (_when, reply, message) => {
    const auth = await signedInAuth();
    answer('/sign-out', reply);

    await expect(auth.signOut()).rejects.toThrow(message);
    expect((await auth.headers()).Cookie).toContain('better-auth.session_token=abc');
  });

  test('성공하면 서버의 세션을 끝낸 뒤 iPhone에 보관한 세션도 지운다', async () => {
    const auth = await signedInAuth();
    server.mockClear();
    answer('/sign-out', json({ success: true }));

    await auth.signOut();

    expect(server).toHaveBeenCalledTimes(1);
    expect(lastRequest().method).toBe('POST');
    expect(lastRequest().headers.get('cookie')).toContain('better-auth.session_token=abc');
    expect(lastRequest().headers.get('expo-origin')).toBe('tick://');
    expect((await auth.headers()).Cookie ?? '').not.toContain('session_token');
  });

  test('웹에서도 실패하면 알린다', async () => {
    Platform.OS = 'web';
    const auth = createAuth(API);
    answer('/sign-out', offline);
    await expect(auth.signOut()).rejects.toThrow('인터넷 연결을 확인해 주세요');

    answer('/sign-out', json({ success: true }));
    await expect(auth.signOut()).resolves.toBeUndefined();
    expect(lastRequest().credentials).toBe('include');
  });
});
