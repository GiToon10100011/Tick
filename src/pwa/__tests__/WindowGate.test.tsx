import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useAuth } from '@/auth/authStore';
import { useUi } from '@/compose/uiStore';
import { connectSync, useData } from '@/data/dataStore';

import { claimWindow } from '../singleWindow';
import { fakeLocks } from '../testing/fakeLocks';
import { WindowGate } from '../WindowGate';

jest.mock('@/auth/authClient', () => ({ getAuth: () => ({ check: jest.fn() }) }));

const NOTICE = 'Tick이 다른 창에서 열려 있어요';

beforeEach(async () => {
  connectSync(() => ({ sync: jest.fn(async () => {}), start: jest.fn(), stop: jest.fn() }));
  useData.getState().close();
  useAuth.setState(useAuth.getInitialState(), true);
  useUi.setState(useUi.getInitialState(), true);
  await AsyncStorage.clear();
});

const show = (locks: LockManager | undefined) =>
  render(
    <WindowGate locks={locks}>
      <Text>내 목록</Text>
    </WindowGate>,
  );

test('하나뿐인 창이면 앱을 연다', async () => {
  await show(fakeLocks());

  expect(await screen.findByText('내 목록')).toBeTruthy();
  expect(screen.queryByText(NOTICE)).toBeNull();
});

test('Web Locks가 없으면 기다리지 않고 앱을 연다', async () => {
  await show(undefined);

  expect(screen.getByText('내 목록')).toBeTruthy();
});

test('잠금을 요청하지 못해도 앱을 연다', async () => {
  await show({ request: () => Promise.reject(new Error('SecurityError')) } as unknown as LockManager);

  expect(await screen.findByText('내 목록')).toBeTruthy();
});

test('다른 창이 쓰고 있으면 앱 대신 안내를 보여준다', async () => {
  const locks = fakeLocks();
  await claimWindow(locks, jest.fn());

  await show(locks);

  expect(await screen.findByText(NOTICE)).toBeTruthy();
  expect(screen.queryByText('내 목록')).toBeNull();
});

test('여기서 사용하기를 누르면 다른 창이 남긴 설정과 계정부터 다시 읽는다', async () => {
  const locks = fakeLocks();
  const otherLost = jest.fn();
  await claimWindow(locks, otherLost);
  await show(locks);
  await screen.findByText(NOTICE);
  useAuth.setState({ userId: 'before', email: 'before@example.com', ready: true });
  await AsyncStorage.setItem('tick:ui', JSON.stringify({ state: { theme: 'dark' }, version: 0 }));

  await fireEvent.press(screen.getByRole('button', { name: '여기서 사용하기' }));

  expect(await screen.findByText('내 목록')).toBeTruthy();
  expect(otherLost).toHaveBeenCalledTimes(1);
  expect(useUi.getState().theme).toBe('dark');
  expect(useAuth.getState()).toMatchObject({ userId: null, email: null, ready: false });
});

test('다른 창이 가져가면 목록을 닫고 안내를 보여준다', async () => {
  const locks = fakeLocks();
  await show(locks);
  await screen.findByText('내 목록');
  await act(() => useData.getState().open('u1'));

  await act(async () => {
    await claimWindow(locks, jest.fn(), { steal: true });
  });

  await waitFor(() => expect(screen.getByText(NOTICE)).toBeTruthy());
  expect(screen.queryByText('내 목록')).toBeNull();
  expect(useData.getState().userId).toBeNull();
});
