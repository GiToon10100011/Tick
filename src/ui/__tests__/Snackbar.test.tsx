import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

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

test('5초 동안 보였다가 사라진다', async () => {
  await show('완료했어요');
  await wait(4999);
  expect(screen.getByText('완료했어요')).toBeOnTheScreen();
  await wait(1);
  expect(screen.queryByText('완료했어요')).toBeNull();
});

test('새 알림은 앞 알림을 바꾸고 5초를 다시 센다', async () => {
  await show('완료했어요');
  await wait(4000);
  await show('보관했어요');
  expect(screen.queryByText('완료했어요')).toBeNull();
  await wait(4999);
  expect(screen.getByText('보관했어요')).toBeOnTheScreen();
  await wait(1);
  expect(screen.queryByText('보관했어요')).toBeNull();
});

test('focus를 켜면 실행 취소 버튼으로 초점을 옮긴다', async () => {
  const send = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear();
  await show('완료했어요', jest.fn());
  await wait(1000);
  expect(send).not.toHaveBeenCalled();

  await act(() =>
    useSnackbar.getState().show('삭제했어요', { label: '실행 취소', onPress: jest.fn(), focus: true }),
  );
  await wait(1000);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(expect.anything(), 'focus');
});

test('초점을 옮길 알림은 서서히 나타나지 않는다', async () => {
  const entering = (message: string) => screen.getByText(message).parent?.props.entering;
  await show('완료했어요', jest.fn());
  expect(entering('완료했어요')).toBeDefined();
  await act(() => useSnackbar.getState().hide());

  await act(() =>
    useSnackbar.getState().show('삭제했어요', { label: '실행 취소', onPress: jest.fn(), focus: true }),
  );
  expect(entering('삭제했어요')).toBeUndefined();
});

test('동작을 누르면 한 번 실행하고 닫는다', async () => {
  const undo = jest.fn();
  await show('완료했어요', undo);
  await fireEvent.press(screen.getByRole('button', { name: '실행 취소' }));
  expect(undo).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('완료했어요')).toBeNull();
});
