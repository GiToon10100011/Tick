import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import Login from '@/app/(auth)/login';
import Signup from '@/app/(auth)/signup';
import RootLayout from '@/app/_layout';
import Compose from '@/app/compose';
import Home from '@/app/index';
import Settings from '@/app/settings';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';

import { useAuth } from '../authStore';

// 위젯은 네이티브 모듈이라 테스트 환경에 없다.
jest.mock('@/widgets/syncWidgets', () => ({ syncWidgets: () => {} }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
const mockAuth = { check: jest.fn(), signIn: jest.fn(), signUp: jest.fn(), signOut: jest.fn() };
jest.mock('../authClient', () => ({ getAuth: () => mockAuth }));
const mockQuickActions = {
  pending: null as string | null,
  listeners: new Set<() => void>(),
  /** iOS가 앱에 동작을 넘기는 순간. */
  press(action: string) {
    mockQuickActions.pending = action;
    mockQuickActions.listeners.forEach((listener) => listener());
  },
  async take() {
    const action = mockQuickActions.pending;
    mockQuickActions.pending = null;
    return action;
  },
  addListener(_event: string, listener: () => void) {
    mockQuickActions.listeners.add(listener);
    return { remove: () => mockQuickActions.listeners.delete(listener) };
  },
};
jest.mock('../../../modules/quick-actions', () => ({
  get quickActions() {
    return mockQuickActions;
  },
}));
jest.mock('@/data/connect', () => ({
  connect: () =>
    require('@/data/dataStore').connectSync(() => ({
      sync: async () => {},
      start: () => {},
      stop: () => {},
    })),
}));

const u1 = { userId: 'u1', email: 'a@example.com' };
const NOTICE = '로그인이 풀렸어요. 다시 로그인하면 이어서 동기화합니다.';

beforeEach(async () => {
  for (const mock of Object.values(mockAuth)) mock.mockReset();
  mockAuth.check.mockResolvedValue({ reachable: true, user: null });
  mockAuth.signIn.mockResolvedValue(u1);
  mockAuth.signOut.mockResolvedValue(undefined);
  mockQuickActions.pending = null;
  mockQuickActions.listeners.clear();
  useData.getState().close();
  useUi.setState(useUi.getInitialState(), true);
  await AsyncStorage.clear();
  useAuth.setState(useAuth.getInitialState(), true);
});

const openApp = (initialUrl = '/') =>
  renderRouter(
    {
      _layout: RootLayout,
      index: Home,
      compose: Compose,
      settings: Settings,
      '(auth)/login': Login,
      '(auth)/signup': Signup,
    },
    { initialUrl },
  );
async function rememberLastUser() {
  await AsyncStorage.setItem('tick:lastUserId', u1.userId);
  await AsyncStorage.setItem('tick:lastEmail', u1.email);
}
async function submitLogin() {
  await fireEvent.changeText(screen.getByLabelText('이메일'), u1.email);
  await fireEvent.changeText(screen.getByLabelText('비밀번호'), 'password1');
  await fireEvent.press(screen.getByRole('button', { name: '로그인' }));
}

test('로그인한 적이 없으면 로그인 화면이 열리고, 로그인하면 목록으로 간다', async () => {
  await openApp();
  await screen.findByRole('header', { name: 'Tick에 로그인' });

  await submitLogin();

  expect(await screen.findByRole('header', { name: '전체' })).toBeOnTheScreen();
  expect(mockAuth.signIn).toHaveBeenCalledWith('a@example.com', 'password1');
});

test('고른 테마에 맞춰 열려 있는 화면의 상태 표시줄 글자색을 바꾼다', async () => {
  // 화면마다 정해 주지 않으면 iPhone은 앱에서 고른 테마 대신 시스템 테마로 글자색을 정한다.
  const styles = () => screen.container.queryAll((node) => node.type === 'RNSScreen').map((node) => node.props.statusBarStyle);
  await rememberLastUser();
  await openApp();
  await screen.findByRole('header', { name: '전체' });

  await act(async () => useUi.getState().setTheme('dark'));
  expect(new Set(styles())).toEqual(new Set(['light']));

  await act(async () => useUi.getState().setTheme('light'));
  expect(new Set(styles())).toEqual(new Set(['dark']));
});

test('로그인 화면과 가입 화면을 오간다', async () => {
  await openApp();

  await fireEvent.press(await screen.findByRole('link', { name: '새로 가입하기' }));
  await screen.findByRole('header', { name: 'Tick에 가입' });
  await fireEvent.press(screen.getByRole('link', { name: '로그인하기' }));

  expect(await screen.findByRole('header', { name: 'Tick에 로그인' })).toBeOnTheScreen();
});

test('로그인이 풀려도 목록을 보여 주고, 다시 로그인하면 안내가 사라진다', async () => {
  await rememberLastUser();
  await openApp();
  await screen.findByText(NOTICE);
  expect(screen.getByRole('header', { name: '전체' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('link', { name: '로그인' }));
  await screen.findByRole('header', { name: 'Tick에 로그인' });
  expect(screen.getByLabelText('이메일').props.value).toBe('a@example.com');
  await submitLogin();

  expect(await screen.findByRole('header', { name: '전체' })).toBeOnTheScreen();
  expect(screen.queryByText(NOTICE)).toBeNull();
});

test('기기 글자를 최대로 키워도 로그인 링크는 옆의 안내 글과 같은 2배까지만 커진다', async () => {
  await rememberLastUser();
  await openApp();
  await screen.findByText(NOTICE);
  expect(screen.getByRole('link', { name: '로그인' })).toHaveProp('maxFontSizeMultiplier', 2);
});

test('다시 로그인하지 않고 목록으로 돌아갈 수 있다', async () => {
  await rememberLastUser();
  await openApp();
  await fireEvent.press(await screen.findByRole('link', { name: '로그인' }));

  await fireEvent.press(await screen.findByRole('link', { name: '목록으로 돌아가기' }));

  expect(await screen.findByText(NOTICE)).toBeOnTheScreen();
});

test('로그아웃하면 로그인 화면으로 간다', async () => {
  await rememberLastUser();
  mockAuth.check.mockResolvedValue({ reachable: true, user: u1 });
  await openApp();

  await fireEvent.press(await screen.findByRole('button', { name: '더 보기' }));
  await fireEvent.press(screen.getByRole('button', { name: '설정' }));
  await fireEvent.press(await screen.findByRole('button', { name: '로그아웃' }));

  expect(await screen.findByRole('header', { name: 'Tick에 로그인' })).toBeOnTheScreen();
});

test('홈에서 쓴 할 일이 목록에 나타난다', async () => {
  await rememberLastUser();
  await openApp();

  await fireEvent.changeText(await screen.findByLabelText('할 일 추가…'), '우유 사기');
  await fireEvent.press(screen.getByRole('button', { name: '추가' }));

  expect(await screen.findByText('우유 사기')).toBeOnTheScreen();
  expect(screen.getByLabelText('할 일 추가…').props.value).toBe('');
});

describe('tick://compose 링크', () => {
  test('메모 링크로 열면 홈에서 메모를 바로 쓸 수 있다', async () => {
    await rememberLastUser();

    const app = await openApp('/compose?mode=memo');

    expect(await screen.findByLabelText('메모 남기기…')).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');
    expect(useUi.getState()).toMatchObject({ mode: 'memo', focusToken: 1 });
  });

  test('모르는 종류의 링크면 마지막 모드로 연다', async () => {
    await rememberLastUser();
    useUi.setState({ mode: 'memo' });

    await openApp('/compose?mode=photo');

    expect(await screen.findByLabelText('메모 남기기…')).toBeOnTheScreen();
    expect(useUi.getState()).toMatchObject({ mode: 'memo', focusToken: 1 });
  });

  test('로그인하기 전이면 모드만 바꾸고 로그인 화면을 연다', async () => {
    await openApp('/compose?mode=memo');

    expect(await screen.findByRole('header', { name: 'Tick에 로그인' })).toBeOnTheScreen();
    expect(useUi.getState()).toMatchObject({ mode: 'memo', focusToken: 0 });
  });

  test('저장된 모드를 읽는 중에 열어도 링크의 모드가 이긴다', async () => {
    await rememberLastUser();
    const saved = { owner: u1.userId, mode: 'todo', draft: '쓰던 글', filter: 'all', view: null };
    await AsyncStorage.setItem('tick:ui', JSON.stringify({ state: saved, version: 0 }));
    const real = jest.mocked(AsyncStorage.getItem).getMockImplementation()!;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    jest.mocked(AsyncStorage.getItem).mockImplementation((key, ...rest) => {
      const value = real(key, ...rest);
      return key === 'tick:ui' ? held.then(() => value) : value;
    });
    try {
      const restored = useUi.persist.rehydrate();
      await openApp('/compose?mode=memo');
      await act(async () => {
        release();
        await restored;
      });

      expect((await screen.findByLabelText('메모 남기기…')).props.value).toBe('쓰던 글');
    } finally {
      jest.mocked(AsyncStorage.getItem).mockImplementation(real);
    }
  });
});

describe('아이콘을 길게 눌러 여는 빠른 동작', () => {
  test('앱이 꺼진 상태에서 고르면 켜진 뒤에 연다', async () => {
    await rememberLastUser();
    mockQuickActions.pending = 'memo';

    const app = await openApp();

    expect(await screen.findByLabelText('메모 남기기…')).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');
    expect(useUi.getState()).toMatchObject({ mode: 'memo', focusToken: 1 });
  });

  test('앱을 쓰는 중에 고르면 다른 화면에 있어도 홈에서 연다', async () => {
    await rememberLastUser();
    const app = await openApp('/settings');
    await screen.findByRole('header', { name: '설정' });

    await act(async () => mockQuickActions.press('memo'));
    expect(await screen.findByLabelText('메모 남기기…')).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');

    await act(async () => mockQuickActions.press('todo'));
    expect(await screen.findByLabelText('할 일 추가…')).toBeOnTheScreen();
    expect(useUi.getState()).toMatchObject({ mode: 'todo', focusToken: 2 });
  });
});

test('저장된 목록을 읽지 못하면 다시 시도할 수 있다', async () => {
  await rememberLastUser();
  const real = jest.mocked(AsyncStorage.getItem).getMockImplementation()!;
  let broken = true;
  jest.mocked(AsyncStorage.getItem).mockImplementation((key, ...rest) =>
    broken && key.startsWith('tick:data:') ? Promise.reject(new Error('읽기 실패')) : real(key, ...rest),
  );
  try {
    await openApp();
    await screen.findByText('저장된 내용을 읽지 못했어요');

    broken = false;
    await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('header', { name: '전체' })).toBeOnTheScreen();
  } finally {
    jest.mocked(AsyncStorage.getItem).mockImplementation(real);
  }
});
