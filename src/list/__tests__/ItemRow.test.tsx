import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import type { ReactElement } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';

import type { Item } from '@/data/types';
import { ItemRow } from '../ItemRow';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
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
// React Native는 checkbox의 상태를 영어로만 읽어서 iPhone에서는 switch로 알린다.
const checkbox = () => screen.getByRole('switch', { name: '여권 사진 찾기 완료' });

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(Haptics.impactAsync).mockClear();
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
  expect(screen.queryByRole('switch')).toBeNull();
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

/** 줄에 손가락을 대고 민다. 값은 손가락이 움직인 거리이고, 왼쪽이 음수다. */
async function startSwipe() {
  const swipe = createGestureController('item-swipe');
  let x = 0;
  await act(async () => {
    swipe.begin();
    swipe.activate({ translationX: 0 });
  });
  // 제스처는 queueMicrotask로 화면 쪽 함수를 부르는데 가짜 타이머가 이것도 붙잡는다. 시간은 그대로 두고 비운다.
  const flush = () => jest.advanceTimersByTime(0);
  return {
    to: (translationX: number) =>
      act(async () => {
        x = translationX;
        swipe.update({ translationX });
        flush();
      }),
    release: (velocityX = 0) =>
      act(async () => {
        swipe.end({ translationX: x, velocityX });
        flush();
      }),
  };
}

const vibrate = jest.mocked(Haptics.impactAsync);

test('끝까지 밀고 놓으면 줄이 접힌 뒤에 지운다', async () => {
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />);
  const swipe = await startSwipe();
  await swipe.to(-200);
  await swipe.release();
  expect(onDelete).not.toHaveBeenCalled();

  await act(async () => jest.advanceTimersByTime(200));
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(onDelete).toHaveBeenCalledWith(todo);
});

test('조금 밀고 놓으면 빠르게 튕겨도 지우지 않는다', async () => {
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />);
  const swipe = await startSwipe();
  await swipe.to(-100);
  await swipe.release(-3000);
  await act(async () => jest.advanceTimersByTime(1000));
  expect(onDelete).not.toHaveBeenCalled();
  expect(vibrate).not.toHaveBeenCalled();
});

test('놓으면 지워지는 지점을 넘을 때마다 한 번씩 진동한다', async () => {
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={() => {}} />);
  const swipe = await startSwipe();
  await swipe.to(-100);
  expect(vibrate).not.toHaveBeenCalled();
  await swipe.to(-140);
  expect(vibrate).toHaveBeenCalledTimes(1);

  // 손가락이 조금 떨리는 정도로는 다시 진동하지 않는다.
  await swipe.to(-128);
  await swipe.to(-200);
  expect(vibrate).toHaveBeenCalledTimes(1);

  await swipe.to(-60);
  await swipe.to(-200);
  expect(vibrate).toHaveBeenCalledTimes(2);
});

test('넘었다가 되돌려서 놓으면 지우지 않는다', async () => {
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />);
  const swipe = await startSwipe();
  await swipe.to(-200);
  await swipe.to(-60);
  await swipe.release();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(onDelete).not.toHaveBeenCalled();
});

test('동작 줄이기를 켰으면 놓자마자 지운다', async () => {
  mockReducedMotion.mockReturnValue(true);
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />);
  const swipe = await startSwipe();
  await swipe.to(-200);
  await swipe.release();
  expect(onDelete).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(1000));
  expect(onDelete).toHaveBeenCalledTimes(1);
});

test('줄이 접히는 동안 화면을 떠나도 지운다', async () => {
  const onDelete = jest.fn();
  const { unmount } = await renderRow(
    <ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} onDelete={onDelete} />,
  );
  const swipe = await startSwipe();
  await swipe.to(-200);
  await swipe.release();
  await unmount();
  jest.advanceTimersByTime(200);
  expect(onDelete).toHaveBeenCalledTimes(1);
});

test('완료로 사라지는 중에 밀어서 지우면 완료하지 않는다', async () => {
  const onArchive = jest.fn();
  const onDelete = jest.fn();
  await renderRow(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} onDelete={onDelete} />);
  await fireEvent.press(checkbox());
  await act(async () => jest.advanceTimersByTime(100));
  const swipe = await startSwipe();
  await swipe.to(-200);
  await swipe.release();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(onArchive).not.toHaveBeenCalled();
  expect(onDelete).toHaveBeenCalledTimes(1);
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
