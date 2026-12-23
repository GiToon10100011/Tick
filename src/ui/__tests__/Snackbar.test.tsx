import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Snackbar, useSnackbar } from '../Snackbar';

const show = (message: string, onPress?: () => void) =>
  act(() =>
    useSnackbar.getState().show(message, onPress && { label: '실행 취소', onPress }),
  );
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

beforeEach(async () => {
  jest.useFakeTimers();
  useSnackbar.getState().hide();
  await render(<Snackbar />);
});
afterEach(() => jest.useRealTimers());

test('3초 동안 보였다가 사라진다', async () => {
  await show('완료했어요');
  await wait(2999);
  expect(screen.getByText('완료했어요')).toBeOnTheScreen();
  await wait(1);
  expect(screen.queryByText('완료했어요')).toBeNull();
});

test('새 알림은 앞 알림을 바꾸고 3초를 다시 센다', async () => {
  await show('완료했어요');
  await wait(2000);
  await show('보관했어요');
  expect(screen.queryByText('완료했어요')).toBeNull();
  await wait(2999);
  expect(screen.getByText('보관했어요')).toBeOnTheScreen();
  await wait(1);
  expect(screen.queryByText('보관했어요')).toBeNull();
});

test('동작을 누르면 한 번 실행하고 닫는다', async () => {
  const undo = jest.fn();
  await show('완료했어요', undo);
  await fireEvent.press(screen.getByRole('button', { name: '실행 취소' }));
  expect(undo).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('완료했어요')).toBeNull();
});
