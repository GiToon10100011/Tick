import { router, Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Home from '@/app/index';
import EditItem from '@/app/item/[id]';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import type { Kind } from '@/data/types';
import { confirm } from '@/ui/confirm';
import { useSnackbar } from '@/ui/Snackbar';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/auth/LoginNotice', () => ({ LoginNotice: () => null }));
jest.mock('@/auth/requestSignOut', () => ({ requestSignOut: jest.fn() }));
jest.mock('@/ui/confirm', () => ({ confirm: jest.fn() }));

const ask = jest.mocked(confirm);
const store = useData.getInitialState();
const updateItem = jest.fn(store.updateItem);

beforeEach(() => {
  ask.mockReset();
  updateItem.mockClear();
  useData.setState({ ...store, updateItem, userId: 'u1' }, true);
  useUi.setState(useUi.getInitialState(), true);
  useSnackbar.getState().hide();
});

const Layout = () => (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false }} />
  </GestureHandlerRootView>
);
const open = (initialUrl: string) =>
  renderRouter({ _layout: Layout, index: Home, 'item/[id]': EditItem }, { initialUrl });
/** renderRouter가 screen에 붙여 주지만 타입 선언에는 빠져 있다. */
const pathname = () => (screen as typeof screen & { getPathname(): string }).getPathname();
const add = (text: string, kind: Kind = 'todo') =>
  useData.getState().addItem({ text, kind, category_id: null })!.id;

/** 홈에서 항목을 눌러 편집 화면을 연다. */
async function edit(text: string, kind?: Kind) {
  const id = add(text, kind);
  await open('/');
  await fireEvent.press(screen.getByText(text));
  expect(pathname()).toBe(`/item/${id}`);
  return id;
}
const field = () => screen.getByLabelText('내용');
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const saved = (id: string) => useData.getState().view.items.find((item) => item.id === id);

test('저장하면 바뀐 필드만 updateItem으로 보낸다', async () => {
  const id = await edit('여권 사진 찾기');
  expect(field().props.value).toBe('여권 사진 찾기');

  await fireEvent.changeText(field(), '여권 사진 찍기');
  await press('저장');

  expect(updateItem.mock.calls).toEqual([[id, { text: '여권 사진 찍기' }]]);
  expect(pathname()).toBe('/');
  expect(screen.getByText('여권 사진 찍기')).toBeOnTheScreen();
});

test('바뀐 것이 없으면 호출하지 않는다', async () => {
  await edit('여권 사진 찾기');

  // 저장할 때 앞뒤 공백은 지우므로 공백만 더한 것은 바뀐 것이 아니다.
  await fireEvent.changeText(field(), '여권 사진 찾기 ');
  await press('저장');

  expect(updateItem).not.toHaveBeenCalled();
  expect(pathname()).toBe('/');
});

test('본문을 비우면 저장 버튼이 비활성', async () => {
  await edit('여권 사진 찾기');
  expect(button('저장')).toBeEnabled();

  await fireEvent.changeText(field(), '  \n');

  expect(button('저장')).toBeDisabled();
});

test('할 일을 메모로 바꿔 저장할 수 있다', async () => {
  const id = await edit('을지로 카페 이름');
  expect(button('할 일')).toBeSelected();

  await press('메모');
  expect(button('메모')).toBeSelected();
  await press('저장');

  expect(updateItem.mock.calls).toEqual([[id, { kind: 'memo' }]]);
  expect(saved(id)?.kind).toBe('memo');
});

test('분류를 바꿔 저장하고 다시 미분류로 되돌릴 수 있다', async () => {
  const seoul = useData.getState().addCategory('서울');
  const id = await edit('여권 사진 찾기');
  // 뒤의 홈 화면에도 같은 이름의 버튼이 있다. 위에 있는 것을 누른다.
  const pick = (name: string) => fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!);

  await pick('미분류');
  await pick('서울');
  await press('저장');
  expect(updateItem).toHaveBeenCalledWith(id, { category_id: seoul.id });

  await fireEvent.press(screen.getByText('여권 사진 찾기'));
  await pick('서울');
  await pick('미분류');
  await press('저장');
  expect(updateItem).toHaveBeenLastCalledWith(id, { category_id: null });
});

test('편집 중 다른 기기에서 삭제되면 화면을 닫고 알린다', async () => {
  const id = await edit('여권 사진 찾기');

  await act(() => useData.getState().deleteItem(id));

  expect(pathname()).toBe('/');
  expect(screen.getByText('다른 기기에서 삭제된 항목이에요')).toBeOnTheScreen();
  expect(useData.getState().view.items).toEqual([]);
});

test('글을 고치는 중에 다른 기기에서 삭제되면 고치던 글을 새 글로 남긴다', async () => {
  const id = await edit('을지로 카페', 'memo');
  await fireEvent.changeText(field(), '을지로 카페 이름 찾기');

  await act(() => useData.getState().deleteItem(id));

  expect(pathname()).toBe('/');
  expect(ask).not.toHaveBeenCalled();
  expect(
    screen.getByText('다른 기기에서 삭제된 항목이라 고치던 내용을 새 글로 남겼어요'),
  ).toBeOnTheScreen();
  const { items } = useData.getState().view;
  expect(items).toEqual([expect.objectContaining({ text: '을지로 카페 이름 찾기', kind: 'memo' })]);
  expect(items[0].id).not.toBe(id);
  expect(useUi.getState().edits).toEqual({});
});

test.each([
  ['닫히면', null],
  ['바뀌면', 'u2'],
])('글을 고치는 중에 계정이 %s 새 글을 만들지 않고 고치던 내용을 둔다', async (_, userId) => {
  const id = await edit('여권 사진 찾기');
  await fireEvent.changeText(field(), '여권 사진 찍기');

  await act(() => useData.setState({ userId, ops: [], view: store.view }));

  expect(useData.getState().ops).toEqual([]);
  expect(useData.getState().view.items).toEqual([]);
  expect(useUi.getState().edits).toEqual({ [id]: { text: '여권 사진 찍기' } });
});

test('원래대로 돌려놓으면 고치던 내용으로 남기지 않는다', async () => {
  await edit('여권 사진 찾기');
  await fireEvent.changeText(field(), '여권 사진 찍기');
  await press('메모');

  await fireEvent.changeText(field(), '여권 사진 찾기');
  await press('할 일');

  expect(useUi.getState().edits).toEqual({});
});

test('저장하지 못하고 화면이 사라져도 다시 열면 고치던 내용이 남아 있다', async () => {
  const id = await edit('여권 사진 찾기');
  await fireEvent.changeText(field(), '여권 사진 찍기');
  await press('메모');
  await screen.unmount();

  await open(`/item/${id}`);

  expect(field().props.value).toBe('여권 사진 찍기');
  expect(button('메모')).toBeSelected();
  expect(screen.getByText('저장하지 않은 내용을 불러왔어요')).toBeOnTheScreen();
  expect(saved(id)).toMatchObject({ text: '여권 사진 찾기', kind: 'todo' });
});

test('처음 고칠 때는 불러왔다고 알리지 않는다', async () => {
  await edit('여권 사진 찾기');
  await fireEvent.changeText(field(), '여권 사진 찍기');

  expect(screen.queryByText('저장하지 않은 내용을 불러왔어요')).toBeNull();
});

test.each([
  ['저장하면', () => press('저장')],
  ['완료하면', () => press('완료')],
  [
    '버리면',
    () => {
      ask.mockResolvedValueOnce(true);
      return press('닫기');
    },
  ],
])('%s 고치던 내용을 기기에서 지운다', async (_, leave) => {
  const id = await edit('여권 사진 찾기');
  await fireEvent.changeText(field(), '여권 사진 찍기');
  expect(useUi.getState().edits).toEqual({ [id]: { text: '여권 사진 찍기' } });

  await leave();

  expect(pathname()).toBe('/');
  expect(useUi.getState().edits).toEqual({});
});

test('고치는 동안 다른 기기에서 바뀐 다른 필드는 그대로 둔다', async () => {
  const id = await edit('을지로 카페 이름');
  await fireEvent.changeText(field(), '을지로 카페 이름 찾기');

  await act(() => store.updateItem(id, { kind: 'memo' }));
  expect(button('메모')).toBeSelected();
  await press('저장');

  expect(updateItem.mock.calls).toEqual([[id, { text: '을지로 카페 이름 찾기' }]]);
  expect(saved(id)).toMatchObject({ kind: 'memo', text: '을지로 카페 이름 찾기' });
});

test('바뀐 것이 없으면 묻지 않고 닫는다', async () => {
  await edit('여권 사진 찾기');

  await press('닫기');

  expect(ask).not.toHaveBeenCalled();
  expect(pathname()).toBe('/');
});

test.each([
  ['닫기 버튼', () => press('닫기')],
  ['뒤로 가기', () => act(() => router.back())],
])('저장하지 않은 변경이 있으면 버릴지 묻는다: %s', async (_, close) => {
  const id = await edit('여권 사진 찾기');
  await fireEvent.changeText(field(), '여권 사진 찍기');

  ask.mockResolvedValueOnce(false);
  await close();
  expect(ask).toHaveBeenCalledWith(
    expect.objectContaining({ title: '변경한 내용을 버릴까요?', confirmLabel: '버리기' }),
  );
  expect(pathname()).toBe(`/item/${id}`);
  expect(field().props.value).toBe('여권 사진 찍기');

  ask.mockResolvedValueOnce(true);
  await close();
  expect(pathname()).toBe('/');
  expect(ask).toHaveBeenCalledTimes(2);
  expect(saved(id)?.text).toBe('여권 사진 찾기');
});

test('완료를 누르면 고친 내용을 저장하고 아카이브로 옮긴다', async () => {
  const id = await edit('여권 사진 찾기');
  await fireEvent.changeText(field(), '여권 사진 찍기');

  await press('완료');

  expect(ask).not.toHaveBeenCalled();
  expect(pathname()).toBe('/');
  expect(saved(id)).toMatchObject({ text: '여권 사진 찍기', is_archived: true });
  await press('실행 취소');
  expect(screen.getByText('여권 사진 찍기')).toBeOnTheScreen();
});

test('본문을 지운 채 보관하면 원래 본문으로 보관한다', async () => {
  const id = await edit('을지로 카페 이름', 'memo');
  await fireEvent.changeText(field(), '');

  await press('보관');

  expect(saved(id)).toMatchObject({ text: '을지로 카페 이름', is_archived: true });
  expect(screen.getByText('보관했어요')).toBeOnTheScreen();
});

test('이미 보관한 항목에는 완료 버튼이 없다', async () => {
  const id = add('여권 사진 찾기');
  useData.getState().archiveItem(id);

  await open(`/item/${id}`);

  expect(field().props.value).toBe('여권 사진 찾기');
  expect(screen.queryByRole('button', { name: '완료' })).toBeNull();
});

test('없는 항목의 주소로 열면 알리지 않고 홈으로 간다', async () => {
  await open('/item/missing');

  expect(pathname()).toBe('/');
  expect(screen.queryByText('다른 기기에서 삭제된 항목이에요')).toBeNull();
});
