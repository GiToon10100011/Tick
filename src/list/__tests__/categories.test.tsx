import { Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Archive from '@/app/archive';
import Home from '@/app/index';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { confirm } from '@/ui/confirm';

jest.mock('@/ui/confirm', () => ({ confirm: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/auth/LoginNotice', () => ({ LoginNotice: () => null }));

const Layout = () => (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false }} />
  </GestureHandlerRootView>
);
const open = (initialUrl = '/') =>
  renderRouter(
    { _layout: Layout, index: Home, archive: Archive, settings: () => null },
    { initialUrl },
  );
const pathname = () => (screen as typeof screen & { getPathname(): string }).getPathname();
/** 시트가 열려 있으면 뒤의 화면에도 같은 이름이 있을 수 있다. 위에 있는 것을 누른다. */
const press = (name: string) => fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!);
const title = () => screen.getAllByRole('header')[0];
const data = () => useData.getState();
const add = (text: string, category_id: string | null = null) =>
  data().addItem({ text, kind: 'todo', category_id })!;
const shown = () =>
  screen.getAllByRole('checkbox').map((box) => box.props.accessibilityLabel.replace(' 완료', ''));

beforeEach(() => {
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
  useUi.setState(useUi.getInitialState(), true);
});

test('카테고리를 누르면 그 안의 항목만 보이고 전체를 누르면 모두 보인다', async () => {
  const seoul = data().addCategory('서울');
  add('여권 사진 찾기', seoul.id);
  add('우유 사기');
  await open();

  await press('서울');
  expect(title()).toHaveTextContent('서울');
  expect(shown()).toEqual(['여권 사진 찾기']);

  await press('전체');
  expect(title()).toHaveTextContent('전체');
  expect(shown()).toHaveLength(2);
});

test('카테고리를 만들면 바로 그 카테고리로 간다', async () => {
  await open();

  await press('카테고리 추가');
  await fireEvent.changeText(screen.getByLabelText('카테고리 이름'), '서울 올라갔을 때');
  await press("'서울 올라갔을 때' 만들기");

  expect(title()).toHaveTextContent('서울 올라갔을 때');
  expect(screen.queryByLabelText('카테고리 이름')).toBeNull();
});

test('칩 줄의 목록 버튼으로 카테고리를 옮긴다', async () => {
  data().addCategory('서울');
  await open();

  await press('카테고리 목록');
  await press('서울');

  expect(title()).toHaveTextContent('서울');
  // 시트가 닫혀 남은 '서울'은 칩과 입력창의 분류뿐이고, 앞에 있는 것이 칩이다.
  expect(screen.queryByLabelText('카테고리 이름')).toBeNull();
  expect(screen.getAllByRole('button', { name: '서울' })[0]).toBeSelected();
});

test('보고 있던 카테고리를 목록에서 지우면 전체로 돌아간다', async () => {
  const seoul = data().addCategory('서울');
  add('여권 사진 찾기', seoul.id);
  jest.mocked(confirm).mockResolvedValue(true);
  await open();
  await press('서울');

  await press('카테고리 목록');
  await press('서울 삭제');

  expect(useUi.getState().view).toBeNull();
  expect(shown()).toEqual(['여권 사진 찾기']);
});

test('좁은 화면에는 카테고리 찾기 버튼이 없다', async () => {
  await open();

  expect(screen.queryByLabelText('카테고리 찾기')).toBeNull();
  expect(screen.getByLabelText('카테고리 목록')).toBeOnTheScreen();
});

test('카테고리 안에서 추가하면 그 카테고리에 들어간다', async () => {
  const seoul = data().addCategory('서울');
  await open();
  await press('서울');

  await fireEvent.changeText(screen.getByLabelText('할 일 추가…'), '여권 사진 찾기');
  await press('추가');

  expect(data().view.items[0]).toMatchObject({ text: '여권 사진 찾기', category_id: seoul.id });
});

test('전체에서는 입력창에서 분류를 고를 수 있다', async () => {
  const seoul = data().addCategory('서울');
  await open();

  await press('미분류');
  await press('서울');
  await fireEvent.changeText(screen.getByLabelText('할 일 추가…'), '여권 사진 찾기');
  await press('추가');

  expect(title()).toHaveTextContent('전체');
  expect(data().view.items[0].category_id).toBe(seoul.id);
});

test('보고 있던 카테고리가 다른 기기에서 지워지면 전체로 돌아간다', async () => {
  const seoul = data().addCategory('서울');
  add('여권 사진 찾기', seoul.id);
  await open();
  await press('서울');

  await act(() => data().deleteCategory(seoul.id));

  expect(title()).toHaveTextContent('전체');
  expect(useUi.getState().view).toBeNull();
  expect(shown()).toEqual(['여권 사진 찾기']);
});

test('저장된 목록을 읽기 전에는 보던 카테고리를 잊지 않는다', async () => {
  useData.setState({ userId: null });
  useUi.setState({ view: 'seoul' });
  await open();
  expect(useUi.getState().view).toBe('seoul');
});

test('정렬을 고르면 목록의 순서가 바뀐다', async () => {
  add('나물 사기');
  add('가방 찾기');
  add('다리미 켜기');
  await open();

  await press('더 보기');
  await press('이름순');

  expect(shown()).toEqual(['가방 찾기', '나물 사기', '다리미 켜기']);
  expect(screen.queryByRole('button', { name: '이름순' })).toBeNull();
});

test('더 보기에서 아카이브와 설정으로 간다', async () => {
  await open();
  await press('더 보기');
  await press('아카이브');
  expect(pathname()).toBe('/archive');

  await press('뒤로');
  await press('더 보기');
  await press('설정');
  expect(pathname()).toBe('/settings');
});

test('아카이브의 정렬은 목록과 따로 기억한다', async () => {
  for (const text of ['나물 사기', '가방 찾기']) data().archiveItem(add(text).id);
  await open('/archive');

  await press('정렬');
  await press('이름순');

  expect(screen.getAllByText(/나물 사기|가방 찾기/).map((row) => row.props.children)).toEqual([
    '가방 찾기',
    '나물 사기',
  ]);
  expect(useUi.getState()).toMatchObject({ sortArchive: 'nameAsc', sortActive: 'dateAsc' });
});
