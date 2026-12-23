import { claimWindow } from '../singleWindow';
import { fakeLocks } from '../testing/fakeLocks';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test('첫 창은 true', async () => {
  await expect(claimWindow(fakeLocks(), jest.fn())).resolves.toBe(true);
});

test('두 번째 창은 false', async () => {
  const locks = fakeLocks();
  const onLost = jest.fn();
  await claimWindow(locks, onLost);

  await expect(claimWindow(locks, jest.fn())).resolves.toBe(false);

  await settle();
  expect(onLost).not.toHaveBeenCalled();
});

test('steal이면 true가 되고 먼저 연 창의 onLost가 1회 호출된다', async () => {
  const locks = fakeLocks();
  const first = jest.fn();
  const second = jest.fn();
  await claimWindow(locks, first);

  await expect(claimWindow(locks, second, { steal: true })).resolves.toBe(true);

  await settle();
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).not.toHaveBeenCalled();
});

test('잠금을 요청하지 못하면 오류를 돌려준다', async () => {
  const locks = {
    request: () => Promise.reject(new Error('SecurityError')),
  } as unknown as LockManager;
  const onLost = jest.fn();

  await expect(claimWindow(locks, onLost)).rejects.toThrow('SecurityError');
  expect(onLost).not.toHaveBeenCalled();
});
