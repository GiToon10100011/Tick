import { createRealtimeClient } from '@neon/realtime/client';
import { addNetworkStateListener, type NetworkStateEvent } from 'expo-network';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { openRealtime, watchActive, watchOnline } from '../connect';

jest.mock('@neon/realtime/client', () => ({ createRealtimeClient: jest.fn() }));
jest.mock('expo-network', () => ({ addNetworkStateListener: jest.fn() }));
jest.mock('@/auth/authClient', () => ({ getAuth: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const realOS = Platform.OS;
const realState = AppState.currentState;
const RealWebSocket = globalThis.WebSocket;

afterEach(() => {
  Platform.OS = realOS;
  AppState.currentState = realState;
  globalThis.WebSocket = RealWebSocket;
  delete process.env.EXPO_PUBLIC_REALTIME_URL;
  jest.restoreAllMocks();
});

test('화면이 보이는지를 바로 한 번, 바뀔 때마다 다시 알린다', () => {
  let change: (state: AppStateStatus) => void = () => {};
  const remove = jest.fn();
  AppState.currentState = 'background';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    change = listener as typeof change;
    return { remove } as never;
  });

  const seen: boolean[] = [];
  const stop = watchActive((active) => seen.push(active));
  expect(seen).toEqual([false]);

  change('active');
  change('inactive'); // 제어 센터를 내린 동안에도 화면은 보인다
  change('background');
  expect(seen).toEqual([false, true, true, false]);

  stop();
  expect(remove).toHaveBeenCalledTimes(1);
});

test('인터넷에 닿을 때만 온라인으로 알린다', () => {
  let change: (event: NetworkStateEvent) => void = () => {};
  const remove = jest.fn();
  jest.mocked(addNetworkStateListener).mockImplementation((listener) => {
    change = listener;
    return { remove } as never;
  });

  const online = jest.fn();
  const stop = watchOnline(online);
  expect(online).toHaveBeenCalledTimes(0);

  change({ isConnected: false, isInternetReachable: false });
  change({ isConnected: true, isInternetReachable: false });
  expect(online).toHaveBeenCalledTimes(0);

  change({ isConnected: true, isInternetReachable: true });
  expect(online).toHaveBeenCalledTimes(1);

  change({ isConnected: true }); // 닿는지 모르면 연결 여부를 믿는다
  expect(online).toHaveBeenCalledTimes(2);

  stop();
  expect(remove).toHaveBeenCalledTimes(1);
});

test('네이티브의 Realtime 연결은 허용된 origin을 직접 붙인다', () => {
  Platform.OS = 'ios';
  process.env.EXPO_PUBLIC_REALTIME_URL = 'wss://realtime.example.com';
  const opened: unknown[][] = [];
  globalThis.WebSocket = class {
    constructor(...args: unknown[]) {
      opened.push(args);
    }
  } as never;

  openRealtime();
  const options = jest.mocked(createRealtimeClient).mock.lastCall?.[0];
  expect(options?.url).toBe('wss://realtime.example.com');

  options?.webSocketFactory?.('wss://realtime.example.com/live', ['v1']);
  expect(opened).toEqual([
    ['wss://realtime.example.com/live', ['v1'], { headers: { origin: 'https://tick-puce.vercel.app' } }],
  ]);
});

test('웹의 Realtime 연결은 브라우저에 맡긴다', () => {
  Platform.OS = 'web';
  process.env.EXPO_PUBLIC_REALTIME_URL = 'wss://realtime.example.com';

  openRealtime();
  expect(jest.mocked(createRealtimeClient).mock.lastCall?.[0]).toEqual({
    url: 'wss://realtime.example.com',
  });
});
