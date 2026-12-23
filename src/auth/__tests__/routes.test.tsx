import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import Login from '@/app/(auth)/login';
import Signup from '@/app/(auth)/signup';
import RootLayout from '@/app/_layout';
import Home from '@/app/index';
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
  useData.getState().close();
  await AsyncStorage.clear();
  useAuth.setState(useAuth.getInitialState(), true);
});

const openApp = () =>
  renderRouter(
    { _layout: RootLayout, index: Home, '(auth)/login': Login, '(auth)/signup': Signup },
    { initialUrl: '/' },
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

  await fireEvent.press(await screen.findByRole('button', { name: '로그아웃' }));

  expect(await screen.findByRole('header', { name: 'Tick에 로그인' })).toBeOnTheScreen();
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
