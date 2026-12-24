import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FlatList, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import type { Category, Item } from '@/data/types';
import { ItemList } from '../ItemList';
import { KindFilter } from '../KindFilter';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const seoul: Category = {
  id: 'c1',
  user_id: 'u1',
  name: '서울 올라갔을 때',
  position: 0,
  created_at: '2026-01-01T00:00:00.000Z',
};
const make = (text: string, day: number, rest: Partial<Item> = {}): Item => ({
  id: text,
  user_id: 'u1',
  text,
  kind: 'todo',
  category_id: null,
  is_archived: false,
  created_at: `2026-01-0${day}T12:00:00.000Z`,
  done_at: null,
  ...rest,
});

const list = (addedId: string | null = null) => (
  <ItemList header={<Text>머리말</Text>} addedId={addedId} />
);
const setItems = (...items: Item[]) =>
  useData.setState({ view: { items, categories: [seoul] } });

beforeEach(() => {
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
  useUi.setState(useUi.getInitialState(), true);
});
afterEach(() => jest.restoreAllMocks());

test('남은 항목을 오래된 순서로 보여 준다', async () => {
  setItems(make('나중', 3), make('끝냄', 2, { is_archived: true }), make('먼저', 1));
  await render(list(), { wrapper: GestureHandlerRootView });
  const labels = screen.getAllByRole('checkbox').map((box) => box.props.accessibilityLabel);
  expect(labels).toEqual(['먼저 완료', '나중 완료']);
  expect(screen.getByText('머리말')).toBeOnTheScreen();
});

test('카테고리 이름은 전체에서만 붙는다', async () => {
  setItems(make('여권 사진 찾기', 1, { category_id: 'c1' }));
  await render(list(), { wrapper: GestureHandlerRootView });
  expect(screen.getByText('서울 올라갔을 때')).toBeOnTheScreen();

  await act(() => useUi.getState().setView('c1'));
  expect(screen.getByText('여권 사진 찾기')).toBeOnTheScreen();
  expect(screen.queryByText('서울 올라갔을 때')).toBeNull();
});

test.each([
  ['all', '할 일이나 메모를 남겨 보세요'],
  ['todo', '남은 할 일이 없어요'],
  ['memo', '아직 메모가 없어요'],
] as const)('%s 필터가 비면 안내한다', async (filter, message) => {
  useUi.setState({ filter });
  await render(list(), { wrapper: GestureHandlerRootView });
  expect(screen.getByText(message)).toBeOnTheScreen();
});

test('추가한 항목이 목록에 나타나면 그 자리로 한 번 스크롤한다', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
  setItems(make('먼저', 1), make('나중', 3));
  await render(list(), { wrapper: GestureHandlerRootView });
  expect(scroll).not.toHaveBeenCalled();

  await screen.rerender(list('가운데'));
  expect(scroll).not.toHaveBeenCalled();

  await act(() => setItems(make('먼저', 1), make('가운데', 2), make('나중', 3)));
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));

  await act(() => setItems(make('먼저', 1), make('가운데', 2)));
  expect(scroll).toHaveBeenCalledTimes(1);
});

test('당겨서 새로고침하면 동기화가 끝날 때까지 표시한다', async () => {
  let finish = () => {};
  const syncNow = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  useData.setState({ syncNow });
  await render(list(), { wrapper: GestureHandlerRootView });
  const control = () => screen.getByTestId('item-list').props.refreshControl.props;

  await act(() => void control().onRefresh());
  expect(syncNow).toHaveBeenCalledTimes(1);
  expect(control().refreshing).toBe(true);

  await act(async () => finish());
  expect(control().refreshing).toBe(false);
});

test('종류를 고르면 필터와 입력 모드가 함께 바뀐다', async () => {
  await render(<KindFilter />);
  expect(screen.getByRole('button', { name: '모두' })).toBeSelected();

  await fireEvent.press(screen.getByRole('button', { name: '메모' }));
  expect(screen.getByRole('button', { name: '메모' })).toBeSelected();
  expect(screen.getByRole('button', { name: '모두' })).not.toBeSelected();
  expect(useUi.getState()).toMatchObject({ filter: 'memo', mode: 'memo' });
});
