import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import type { Item } from '@/data/types';
import { ItemRow } from '../ItemRow';

const mockReducedMotion = jest.fn(() => false);
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion(),
}));

const todo: Item = {
  id: 'i1',
  user_id: 'u1',
  text: '여권 사진 찾기',
  kind: 'todo',
  category_id: null,
  is_archived: false,
  created_at: new Date(new Date().getFullYear(), 3, 7, 12).toISOString(),
  done_at: null,
};
const memo: Item = { ...todo, id: 'i2', kind: 'memo', text: '을지로 카페 이름' };

// 밀기 제스처는 앱처럼 루트 뷰 안에 있어야 한다.
const renderRow = (row: ReactElement) => render(row, { wrapper: GestureHandlerRootView });
const checkbox = () => screen.getByRole('checkbox', { name: '여권 사진 찾기 완료' });

beforeEach(() => {
  jest.useFakeTimers();
  mockReducedMotion.mockReturnValue(false);
});
afterEach(() => jest.useRealTimers());

test('할 일은 본문으로 읽히는 체크박스와 날짜를 보여 준다', async () => {
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={() => {}} />);
  expect(checkbox()).not.toBeChecked();
  expect(screen.getByText('여권 사진 찾기')).toBeOnTheScreen();
  expect(screen.getByText('4월 7일')).toBeOnTheScreen();
});

test('메모는 체크박스 없이 두 줄까지만 보여 준다', async () => {
  await renderRow(<ItemRow item={memo} onArchive={() => {}} onOpen={() => {}} onDelete={() => {}} />);
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.getByText('을지로 카페 이름')).toHaveProp('numberOfLines', 2);
});

test('카테고리 이름을 받으면 보여 준다', async () => {
  await renderRow(<ItemRow item={todo} categoryName="서울 올라갔을 때" onArchive={() => {}} onOpen={() => {}} onDelete={() => {}} />);
  expect(screen.getByText('서울 올라갔을 때')).toBeOnTheScreen();
});

test('체크하면 200ms 뒤에 한 번만 완료한다', async () => {
  const onArchive = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} onDelete={() => {}} />);

  await fireEvent.press(checkbox());
  expect(checkbox()).toBeChecked();
  await act(() => jest.advanceTimersByTime(199));
  await fireEvent.press(checkbox());
  expect(onArchive).not.toHaveBeenCalled();

  await act(() => jest.advanceTimersByTime(1));
  expect(onArchive).toHaveBeenCalledWith(todo);
  await act(() => jest.advanceTimersByTime(1000));
  expect(onArchive).toHaveBeenCalledTimes(1);
});

test('본문을 누르면 완료하지 않고 연다', async () => {
  const onArchive = jest.fn();
  const onOpen = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={onArchive} onOpen={onOpen} onDelete={() => {}} />);

  await fireEvent.press(screen.getByText('여권 사진 찾기'));
  await act(() => jest.advanceTimersByTime(1000));

  expect(onOpen).toHaveBeenCalledWith(todo);
  expect(onArchive).not.toHaveBeenCalled();
});

test('체크박스를 누르면 열지 않는다', async () => {
  const onOpen = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={onOpen} onDelete={() => {}} />);
  await fireEvent.press(checkbox());
  expect(onOpen).not.toHaveBeenCalled();
});

// 배경 강조는 본문 버튼이 그리므로, 버튼이 체크박스 옆에서 시작하면 줄이 반쪽만 칠해진다.
test('할 일의 본문 버튼은 체크박스 자리까지 줄 전체를 덮는다', async () => {
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={() => {}} />);
  expect(checkbox()).toHaveStyle({ position: 'absolute', left: 0, width: 44 });
  // 글자는 체크박스 바로 옆에서 시작한다.
  const open = StyleSheet.flatten(
    screen.getByRole('button', { name: /^여권 사진 찾기/ }).props.style,
  );
  expect(open.marginLeft).toBeUndefined();
  expect(open.paddingLeft).toBe(44);
});

test('사라지는 동안 목록에서 빠져도 체크한 일은 완료한다', async () => {
  const onArchive = jest.fn();
  const { unmount } = await renderRow(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} onDelete={() => {}} />);
  await fireEvent.press(checkbox());
  await unmount();
  jest.advanceTimersByTime(200);
  expect(onArchive).toHaveBeenCalledTimes(1);
});

test('동작 줄이기를 켰으면 기다리지 않고 완료한다', async () => {
  mockReducedMotion.mockReturnValue(true);
  const onArchive = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} onDelete={() => {}} />);
  await fireEvent.press(checkbox());
  expect(onArchive).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1000);
  expect(onArchive).toHaveBeenCalledTimes(1);
});

const deleteByVoiceOver = () =>
  fireEvent(screen.getByRole('button', { name: /여권 사진 찾기/ }), 'accessibilityAction', {
    nativeEvent: { actionName: 'delete' },
  });

test('왼쪽으로 끝까지 밀면 지운다', async () => {
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />);
  await fireEvent(screen.getByTestId('item-swipe'), 'swipeableOpen', 'left');
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(onDelete).toHaveBeenCalledWith(todo);
});

test('VoiceOver 동작으로 지울 수 있다', async () => {
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />);
  expect(screen.getByRole('button', { name: /여권 사진 찾기/ })).toHaveProp('accessibilityActions', [
    { name: 'delete', label: '삭제' },
  ]);
  await deleteByVoiceOver();
  expect(onDelete).toHaveBeenCalledTimes(1);
});

test('웹에서는 삭제 버튼으로 지운다', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'web');
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />);
  expect(screen.queryByTestId('item-swipe')).toBeNull();

  const remove = () => screen.getByRole('button', { name: '여권 사진 찾기 삭제' });
  const enter = (pointerType: string) =>
    fireEvent(screen.getByText('여권 사진 찾기'), 'pointerEnter', { nativeEvent: { pointerType } });

  // 손가락으로 줄을 누를 때 버튼이 갑자기 나타나 눌리면 안 된다.
  await enter('touch');
  await fireEvent.press(remove());
  expect(onDelete).not.toHaveBeenCalled();

  await enter('mouse');
  await fireEvent.press(remove());
  expect(onDelete).toHaveBeenCalledTimes(1);
  os.restore();
});

test('사라지는 중에 지우면 완료하지 않는다', async () => {
  const onArchive = jest.fn();
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} onDelete={onDelete} />);
  await fireEvent.press(checkbox());
  await act(() => jest.advanceTimersByTime(100));
  await deleteByVoiceOver();
  await act(() => jest.advanceTimersByTime(200));
  expect(onArchive).not.toHaveBeenCalled();
  expect(onDelete).toHaveBeenCalledTimes(1);
});
