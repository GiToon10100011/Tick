import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import { Dimensions, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Home from '@/app/index';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { modLabel } from '@/desktop/modKey';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@/auth/LoginNotice', () => ({ LoginNotice: () => null }));

const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const size = (width: number) => ({ width, height: 800, scale: 1, fontScale: 1 });
const resize = (width: number) =>
  act(() => Dimensions.set({ window: size(width), screen: size(width) }));
const sidebar = () => screen.queryByLabelText('사이드바');
const button = (name: string) => screen.getByRole('button', { name });

async function open(width: number) {
  await resize(width);
  await renderRouter(
    { index: Home, archive: () => <Text>아카이브 화면</Text>, settings: () => <Text>설정 화면</Text> },
    { wrapper: GestureHandlerRootView },
  );
}

beforeEach(() => {
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
  useUi.setState(useUi.getInitialState(), true);
});
afterEach(() => act(() => Dimensions.set(original)));

test('899px에서는 카테고리 바만 있다', async () => {
  await open(899);
  expect(sidebar()).toBeNull();
  expect(screen.getAllByRole('button', { name: '전체' })).toHaveLength(1);
  expect(screen.queryByText('모드 전환')).toBeNull();
});

test('900px에서는 사이드바만 있다', async () => {
  await open(900);
  expect(within(sidebar()!).getByRole('button', { name: '전체' })).toBeSelected();
  expect(screen.getAllByRole('button', { name: '전체' })).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: '카테고리 추가' })).toHaveLength(1);
  expect(screen.getByText('모드 전환')).toBeOnTheScreen();
});

test('너비가 바뀌어도 draft가 유지된다', async () => {
  await open(899);
  const input = screen.getByLabelText('할 일 추가…');
  await fireEvent.changeText(input, '기차표');
  await resize(900);
  // 입력칸을 새로 만들면 커서와 한글 조합이 끊긴다.
  expect(screen.getByLabelText('할 일 추가…')).toBe(input);
  await resize(899);
  expect(screen.getByLabelText('할 일 추가…')).toBe(input);
  expect(screen.getByDisplayValue('기차표')).toBeOnTheScreen();
});

test('사이드바에서 카테고리를 고르면 그 카테고리를 본다', async () => {
  const trip = useData.getState().addCategory('서울 올라갔을 때');
  await open(1280);
  await fireEvent.press(button('서울 올라갔을 때'));
  expect(useUi.getState().view).toBe(trip.id);
  // 입력창의 분류 칩도 같은 이름이 되므로 사이드바 안에서 찾는다.
  expect(within(sidebar()!).getByRole('button', { name: '서울 올라갔을 때' })).toBeSelected();
  expect(screen.getByRole('header', { name: '서울 올라갔을 때' })).toBeOnTheScreen();

  await fireEvent.press(button('전체'));
  expect(useUi.getState().view).toBeNull();
});

test('사이드바에서 이름을 바꾸고 지울 수 있다', async () => {
  useData.getState().addCategory('장보기');
  await open(900);
  expect(within(sidebar()!).getByLabelText('장보기 삭제')).toBeOnTheScreen();
  expect(within(sidebar()!).getByLabelText('장보기 이름 변경')).toBeOnTheScreen();
  // 사이드바가 길어져도 이름으로 찾을 수 있게 위쪽 버튼은 남긴다.
  expect(button('카테고리 찾기')).toBeOnTheScreen();
});

test('사이드바의 추가 버튼은 카테고리 시트를 연다', async () => {
  await open(1280);
  await fireEvent.press(button('카테고리 추가'));
  expect(screen.getByLabelText('카테고리 이름')).toBeOnTheScreen();
});

test('밖에서 카테고리 시트를 열고, 닫은 뒤 다시 열 수 있다', async () => {
  await open(1280);
  await act(() => useUi.getState().showCategories(true));
  expect(screen.getByLabelText('카테고리 이름')).toBeOnTheScreen();

  await fireEvent.press(button('닫기'));
  expect(screen.queryByLabelText('카테고리 이름')).toBeNull();
  await act(() => useUi.getState().showCategories(true));
  expect(screen.getByLabelText('카테고리 이름')).toBeOnTheScreen();
});

test('다른 화면에서 연 카테고리 시트는 홈이 뜨면 보인다', async () => {
  useUi.getState().showCategories(true);
  await open(1280);
  expect(screen.getByLabelText('카테고리 이름')).toBeOnTheScreen();
});

test.each([
  ['아카이브', '/archive'],
  ['설정', '/settings'],
])('사이드바의 %s 버튼은 그 화면을 연다', async (name, path) => {
  await open(1280);
  await fireEvent.press(button(name));
  expect(screen).toHavePathname(path);
});

test('넓은 화면의 메뉴에는 정렬만 있다', async () => {
  await open(1280);
  await fireEvent.press(button('정렬'));
  await fireEvent.press(button('이름순'));
  expect(useUi.getState().sortActive).toBe('nameAsc');
  // 아카이브와 설정은 사이드바에 하나씩만 있다.
  await fireEvent.press(button('정렬'));
  expect(screen.getAllByText('정렬')).toHaveLength(1);
  expect(screen.getAllByText('아카이브')).toHaveLength(1);
  expect(screen.getAllByText('설정')).toHaveLength(1);
});

test('단축키 표시는 운영체제를 따른다', () => {
  expect(modLabel('MacIntel')).toBe('⌘');
  expect(modLabel('Win32')).toBe('Ctrl');
  expect(modLabel('Linux x86_64')).toBe('Ctrl');
});
