import { registerServiceWorker } from '../registerServiceWorker.web';

const register = jest.fn(async () => {});
let onLoad: (() => void) | undefined;

function browser(navigator: object, readyState = 'interactive') {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigator });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { readyState } });
  Object.defineProperty(globalThis, 'addEventListener', {
    configurable: true,
    value: (type: string, listener: () => void) => {
      if (type === 'load') onLoad = listener;
    },
  });
}

const originals = ['navigator', 'document', 'addEventListener'].map(
  (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
);

beforeEach(() => {
  register.mockClear();
  onLoad = undefined;
});

afterEach(() => {
  Object.assign(globalThis, { __DEV__: true });
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

test('배포한 빌드에서는 화면을 다 불러온 뒤 등록한다', () => {
  Object.assign(globalThis, { __DEV__: false });
  browser({ serviceWorker: { register } });

  registerServiceWorker();
  expect(register).not.toHaveBeenCalled();

  onLoad?.();
  expect(register).toHaveBeenCalledWith('/sw.js');
});

// Expo Router는 화면 파일을 나중에 읽어서, 이 함수가 load 이벤트보다 늦게 불린다.
test('이미 다 불러왔으면 바로 등록한다', () => {
  Object.assign(globalThis, { __DEV__: false });
  browser({ serviceWorker: { register } }, 'complete');

  registerServiceWorker();

  expect(register).toHaveBeenCalledWith('/sw.js');
});

test('개발 중에는 등록하지 않는다', () => {
  browser({ serviceWorker: { register } }, 'complete');

  registerServiceWorker();

  expect(register).not.toHaveBeenCalled();
  expect(onLoad).toBeUndefined();
});

test('서비스 워커가 없는 브라우저에서는 아무것도 하지 않는다', () => {
  Object.assign(globalThis, { __DEV__: false });
  browser({});

  registerServiceWorker();

  expect(onLoad).toBeUndefined();
});
