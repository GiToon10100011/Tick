import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/client';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { apiUrl } from '@/lib/env';

const TIMEOUT_MS = 15_000;
const SCHEME = 'tick';

const OFFLINE = '인터넷 연결을 확인해 주세요';
const SERVER_ERROR = '서버에 문제가 있어요. 잠시 뒤 다시 시도해 주세요';
const TOO_MANY = '시도가 너무 많았어요. 잠시 뒤 다시 시도해 주세요';

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: '이메일 또는 비밀번호가 맞지 않아요',
  INVALID_EMAIL: '이메일 주소를 확인해 주세요',
  EMAIL_PASSWORD_SIGN_UP_DISABLED: '지금은 새로 가입할 수 없어요',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: '이미 가입한 이메일이에요. 로그인해 주세요',
  PASSWORD_TOO_SHORT: '비밀번호는 8자 이상이어야 해요',
  PASSWORD_TOO_LONG: '비밀번호는 128자까지 쓸 수 있어요',
};

export type Account = { userId: string; email: string };
export type SessionCheck = { reachable: boolean; user: Account | null };

export type AuthApi = {
  signIn(email: string, password: string): Promise<Account>;
  signUp(email: string, password: string): Promise<Account>;
  signOut(): Promise<void>;
  /** 서버가 제대로 답했을 때만 reachable이 true다. */
  check(): Promise<SessionCheck>;
  /** 우리 API를 부를 때 붙일 인증 헤더. 웹은 브라우저가 쿠키를 보내므로 비어 있다. */
  headers(): Promise<Record<string, string>>;
  credentials: 'omit' | 'include';
};

type Failure = { status: number; code?: string | undefined };
type Result = { data: unknown; error: Failure | null };

function failureMessage({ status, code }: Failure): string {
  if (status === 429) return TOO_MANY;
  return (code && MESSAGES[code]) || SERVER_ERROR;
}

function readAccount(data: unknown): Account | null {
  const user = (data as { user?: { id?: unknown; email?: unknown } } | null)?.user;
  if (typeof user?.id !== 'string' || typeof user.email !== 'string') return null;
  return { userId: user.id, email: user.email };
}

/** 와이파이 로그인 화면은 200 HTML을 돌려준다. 그래서 상태 코드가 아니라 내용으로 성공을 판단한다. */
async function unwrap<T>(request: Promise<Result>, read: (data: unknown) => T | null): Promise<T> {
  const { data, error } = await request.catch((cause: unknown) => {
    throw new Error(OFFLINE, { cause });
  });
  if (error) throw new Error(failureMessage(error));
  const value = read(data);
  if (value === null) throw new Error(OFFLINE);
  return value;
}

const readSuccess = (data: unknown) =>
  (data as { success?: unknown } | null)?.success === true ? true : null;

async function postSignOut(baseUrl: string, cookie: string): Promise<Result> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/api/auth/sign-out`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'content-type': 'application/json', 'expo-origin': `${SCHEME}://`, cookie },
      body: '{}',
      signal: abort.signal,
    });
    const data: unknown = await response.json().catch(() => null);
    if (response.ok) return { data, error: null };
    const code = (data as { code?: unknown } | null)?.code;
    return {
      data: null,
      error: { status: response.status, code: typeof code === 'string' ? code : undefined },
    };
  } finally {
    clearTimeout(timer);
  }
}

export function createAuth(baseUrl: string): AuthApi {
  const native = Platform.OS !== 'web';
  const credentials = native ? 'omit' : 'include';
  const client = createAuthClient({
    baseURL: baseUrl,
    fetchOptions: { credentials, timeout: TIMEOUT_MS },
    // 웹에서는 이 플러그인이 스스로 아무 일도 하지 않는다.
    plugins: [expoClient({ scheme: SCHEME, storagePrefix: 'tick', storage: SecureStore })],
  });

  return {
    credentials,
    signIn: (email, password) => unwrap(client.signIn.email({ email, password }), readAccount),
    signUp: (email, password) =>
      unwrap(
        client.signUp.email({ email, password, name: email.split('@')[0] || email }),
        readAccount,
      ),

    async signOut() {
      if (!native) {
        await unwrap(client.signOut(), readSuccess);
        return;
      }
      // 플러그인의 signOut은 요청을 보내기 전에 기기 쿠키부터 지운다. 요청이 실패하면 서버 세션은
      // 남고 기기는 로그아웃된 상태가 되므로, 서버에 먼저 알리고 성공했을 때만 기기에서 지운다.
      await unwrap(postSignOut(baseUrl, await client.getCookie()), readSuccess);
      await client.signOut({
        fetchOptions: {
          customFetchImpl: async () =>
            new Response('{"success":true}', { headers: { 'content-type': 'application/json' } }),
        },
      });
    },

    async check() {
      try {
        const { data, error } = (await client.getSession()) as Result;
        if (!error && data === null) return { reachable: true, user: null };
        const user = error ? null : readAccount(data);
        return { reachable: user !== null, user };
      } catch {
        return { reachable: false, user: null };
      }
    },

    async headers(): Promise<Record<string, string>> {
      if (!native) return {};
      const cookie = await client.getCookie();
      return cookie ? { Cookie: cookie } : {};
    },
  };
}

let shared: AuthApi | null = null;

export function getAuth(): AuthApi {
  shared ??= createAuth(apiUrl());
  return shared;
}
