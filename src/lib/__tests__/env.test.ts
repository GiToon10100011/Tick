import { Platform } from 'react-native';

import { apiUrl, realtimeUrl } from '@/lib/env';

const globals = globalThis as unknown as { __DEV__: boolean };

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com';
  process.env.EXPO_PUBLIC_REALTIME_URL = 'wss://realtime.example.com/live';
});
afterEach(() => {
  jest.restoreAllMocks();
  // 객체를 통째로 바꾸면 안 된다. Expo가 바꿔 넣은 코드는 처음의 process.env를 계속 본다.
  delete process.env.EXPO_PUBLIC_API_URL;
  delete process.env.EXPO_PUBLIC_REALTIME_URL;
  globals.__DEV__ = true;
  Reflect.deleteProperty(window, 'location');
});

function productionBuild(os: 'web' | 'ios') {
  globals.__DEV__ = false;
  jest.replaceProperty(Platform, 'OS', os);
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { origin: 'https://tick.example.com' },
  });
}

test('환경변수에 적은 주소를 돌려준다', () => {
  expect(apiUrl()).toBe('https://api.example.com');
  expect(realtimeUrl()).toBe('wss://realtime.example.com/live');
});

test('API 주소 끝의 /는 뗀다', () => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com/';

  expect(apiUrl()).toBe('https://api.example.com');
});

test('값이 없거나 비어 있으면 변수 이름을 담은 오류를 던진다', () => {
  delete process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_REALTIME_URL = '';

  expect(() => apiUrl()).toThrow('EXPO_PUBLIC_API_URL');
  expect(() => realtimeUrl()).toThrow('EXPO_PUBLIC_REALTIME_URL');
});

test('배포한 웹의 API 주소는 환경변수와 상관없이 지금 주소와 같다', () => {
  productionBuild('web');

  expect(apiUrl()).toBe('https://tick.example.com');
});

test('배포한 iPhone 앱은 환경변수의 API 주소를 쓴다', () => {
  productionBuild('ios');

  expect(apiUrl()).toBe('https://api.example.com');
});

test('개발 중인 웹은 환경변수의 API 주소를 쓴다', () => {
  productionBuild('web');
  globals.__DEV__ = true;

  expect(apiUrl()).toBe('https://api.example.com');
});
