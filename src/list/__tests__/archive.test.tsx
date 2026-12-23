import { Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { Ref } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Archive from '@/app/archive';
import Home from '@/app/index';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import type { Kind } from '@/data/types';
import { confirm } from '@/ui/confirm';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/auth/LoginNotice', () => ({ LoginNotice: () => null }));
jest.mock('@/auth/requestSignOut', () => ({ requestSignOut: jest.fn() }));
jest.mock('@/ui/confirm', () => ({ confirm: jest.fn() }));
// 실제로 미는 동작은 시뮬레이터에서 확인하고, 여기서는 다 밀었을 때 하는 일만 본다.
const mockCloseSwipe = jest.fn();
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const { createElement, useImperativeHandle } = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ ref, ...props }: { ref: Ref<unknown> }) => {
      useImperativeHandle(ref, () => ({ close: mockCloseSwipe }));
      return createElement(View, props);
    },
  };
});

const ask = jest.mocked(confirm);
const store = useData.getInitialState();
const deleteItem = jest.fn(store.deleteItem);

beforeEach(() => {
  ask.mockReset();
  deleteItem.mockClear();
  mockCloseSwipe.mockClear();
  useData.setState({ ...store, deleteItem, userId: 'u1' }, true);
  useUi.setState(useUi.getInitialState(), true);
});

const Layout = () => (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false }} />
  </GestureHandlerRootView>
);
/** renderRouter가 screen에 붙여 주지만 타입 선언에는 빠져 있다. */
const pathname = () => (screen as typeof screen & { getPathname(): string }).getPathname();
const open = (initialUrl = '/archive') =>
  renderRouter({ _layout: Layout, index: Home, archive: Archive }, { initialUrl });
function archived(text: string, kind: Kind = 'todo') {
  const { id } = useData.getState().addItem({ text, kind, category_id: null })!;
  useData.getState().archiveItem(id);
  return id;
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

test('아카이브에서 복구하면 목록에서 사라진다', async () => {
  const id = archived('여권 사진 찾기');
  archived('을지로 카페 이름', 'memo');
  await open();

  await press('여권 사진 찾기 복구');

  expect(screen.queryByText('여권 사진 찾기')).toBeNull();
  expect(screen.getByText('을지로 카페 이름')).toBeOnTheScreen();
  expect(useData.getState().view.items.find((item) => item.id === id)).toMatchObject({
    is_archived: false,
    done_at: null,
  });
});

test('영구 삭제는 확인한 뒤에만 deleteItem을 호출한다', async () => {
  const id = archived('여권 사진 찾기');
  await open();

  ask.mockResolvedValueOnce(false);
  await press('여권 사진 찾기 영구 삭제');
  expect(ask).toHaveBeenCalledWith({
    title: '완전히 삭제할까요?',
    message: '되돌릴 수 없어요.',
    confirmLabel: '삭제',
  });
  expect(deleteItem).not.toHaveBeenCalled();

  ask.mockResolvedValueOnce(true);
  await press('여권 사진 찾기 영구 삭제');
  expect(deleteItem.mock.calls).toEqual([[id]]);
  expect(screen.queryByText('여권 사진 찾기')).toBeNull();
});

test('왼쪽으로 밀어도 같은 확인을 거치고, 취소하면 행이 제자리로 돌아온다', async () => {
  const id = archived('여권 사진 찾기');
  await open();
  const swipe = () => fireEvent(screen.getByTestId('archive-swipe'), 'swipeableOpen', 'left');

  ask.mockResolvedValueOnce(false);
  await swipe();
  expect(mockCloseSwipe).toHaveBeenCalledTimes(1);
  expect(deleteItem).not.toHaveBeenCalled();

  ask.mockResolvedValueOnce(true);
  await swipe();
  expect(deleteItem.mock.calls).toEqual([[id]]);
});

test('확인 창이 떠 있는 동안 다시 눌러도 한 번만 묻는다', async () => {
  archived('여권 사진 찾기');
  await open();
  let answer = (_: boolean) => {};
  ask.mockReturnValue(new Promise((resolve) => (answer = resolve)));

  await press('여권 사진 찾기 영구 삭제');
  await press('여권 사진 찾기 영구 삭제');
  expect(ask).toHaveBeenCalledTimes(1);

  await act(async () => answer(false));
  await press('여권 사진 찾기 영구 삭제');
  expect(ask).toHaveBeenCalledTimes(2);
});

test('최근에 보관한 것부터 보관한 날짜와 함께 보여 준다', async () => {
  const at = (day: string) => new Date(`2020-03-${day}T12:00:00`).toISOString();
  const [first, second] = [archived('먼저 끝낸 일'), archived('나중에 끝낸 일')];
  const done = { [first]: at('05'), [second]: at('09') };
  const { view } = useData.getState();
  useData.setState({
    view: { ...view, items: view.items.map((i) => ({ ...i, created_at: at('01'), done_at: done[i.id] })) },
  });
  await open();

  expect(screen.getAllByText(/끝낸 일/).map((node) => node.props.children)).toEqual([
    '나중에 끝낸 일',
    '먼저 끝낸 일',
  ]);
  expect(screen.getByText('2020년 3월 9일')).toBeOnTheScreen();
  expect(screen.queryByText('2020년 3월 1일')).toBeNull();
});

test('홈에서 아카이브로 갔다가 뒤로 돌아온다', async () => {
  await open('/');

  await press('더 보기');
  await press('아카이브');
  expect(pathname()).toBe('/archive');
  expect(screen.getByText('완료한 할 일과 보관한 메모가 여기에 모여요')).toBeOnTheScreen();

  await press('뒤로');
  expect(pathname()).toBe('/');
});

test('아카이브 주소로 바로 들어와도 뒤로 누르면 홈으로 간다', async () => {
  await open();

  await press('뒤로');

  expect(pathname()).toBe('/');
});
