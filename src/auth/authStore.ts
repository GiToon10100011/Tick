import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { getAuth, type Account } from './authClient';
import { reduceAuth, type AuthState } from './gate';

const USER_KEY = 'tick:lastUserId';
const EMAIL_KEY = 'tick:lastEmail';

type Auth = AuthState & {
  email: string | null;
  /** 앱을 열 때 한 번. 마지막 사용자가 있으면 서버 답을 기다리지 않고 목록부터 연다. */
  restore(): Promise<void>;
  /** API가 401을 돌려줬을 때 세션이 정말 끝났는지 확인한다. */
  recheck(): Promise<void>;
  /** 실패하면 화면에 그대로 보여 줄 수 있는 메시지로 throw한다. */
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
};

// 로그인이나 로그아웃에 성공할 때마다 올린다. 그 전에 시작한 세션 확인의 답은 버린다.
let generation = 0;
let checking: Promise<void> | null = null;

function invalidateChecks() {
  generation += 1;
  checking = null;
}

async function readLast(): Promise<{ userId: string; email: string | null } | null> {
  try {
    const [userId, email] = await Promise.all([
      AsyncStorage.getItem(USER_KEY),
      AsyncStorage.getItem(EMAIL_KEY),
    ]);
    return userId ? { userId, email } : null;
  } catch (error) {
    console.warn('마지막 사용자를 읽지 못했어요', error);
    return null;
  }
}

async function writeLast(account: Account | null): Promise<void> {
  try {
    await Promise.all(
      account
        ? [
            AsyncStorage.setItem(USER_KEY, account.userId),
            AsyncStorage.setItem(EMAIL_KEY, account.email),
          ]
        : [AsyncStorage.removeItem(USER_KEY), AsyncStorage.removeItem(EMAIL_KEY)],
    );
  } catch (error) {
    console.warn('마지막 사용자를 저장하지 못했어요', error);
  }
}

export const useAuth = create<Auth>()((set, get) => {
  async function enter(account: Account) {
    invalidateChecks();
    await writeLast(account);
    set((s) => ({
      ...reduceAuth(s, { type: 'signedIn', userId: account.userId }, s.userId),
      email: account.email,
    }));
  }

  async function runCheck() {
    const mine = generation;
    const { reachable, user } = await getAuth().check();
    const { userId } = get();
    if (mine !== generation || !reachable || userId === null) return;
    set((s) =>
      user?.userId === userId
        ? { needsLogin: false }
        : reduceAuth(s, { type: 'expired' }, userId),
    );
  }

  return {
    userId: null,
    email: null,
    ready: false,
    needsLogin: false,

    async restore() {
      const mine = generation;
      const last = await readLast();
      if (mine !== generation) return;
      const lastUserId = last?.userId ?? null;
      if (last) {
        set((s) => ({
          ...reduceAuth(s, { type: 'restored', userId: null, reachable: false }, lastUserId),
          email: last.email,
        }));
      }

      const { reachable, user } = await getAuth().check();
      if (mine !== generation) return;
      if (user) {
        await enter(user);
        return;
      }
      set((s) => reduceAuth(s, { type: 'restored', userId: null, reachable }, lastUserId));
    },

    recheck() {
      if (checking) return checking;
      const run = runCheck().finally(() => {
        if (checking === run) checking = null;
      });
      checking = run;
      return run;
    },

    async signIn(email, password) {
      await enter(await getAuth().signIn(email, password));
    },

    async signUp(email, password) {
      await enter(await getAuth().signUp(email, password));
    },

    async signOut() {
      await getAuth().signOut();
      invalidateChecks();
      await writeLast(null);
      set((s) => ({ ...reduceAuth(s, { type: 'signedOut' }, null), email: null }));
    },
  };
});
