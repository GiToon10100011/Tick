import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { FlatList } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import Home from '@/app/index';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { useSnackbar } from '@/ui/Snackbar';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  selectionAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@/auth/LoginNotice', () => ({ LoginNotice: () => null }));
jest.mock('@/auth/requestSignOut', () => ({ requestSignOut: jest.fn() }));

const add = (text: string, kind: 'todo' | 'memo' = 'todo') =>
  useData.getState().addItem({ text, kind, category_id: null })!;
const complete = async (text: string) => {
  await fireEvent.press(screen.getByRole('checkbox', { name: `${text} 완료` }));
  await act(() => jest.advanceTimersByTime(200));
};

beforeEach(() => {
  jest.useFakeTimers();
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
  useUi.setState(useUi.getInitialState(), true);
  useSnackbar.getState().hide();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const open = () => renderRouter({ index: Home }, { wrapper: GestureHandlerRootView });

test('완료한 할 일은 사라지고 실행 취소하면 돌아온다', async () => {
  add('여권 사진 찾기');
  await open();
  await complete('여권 사진 찾기');
  expect(screen.queryByText('여권 사진 찾기')).toBeNull();
  expect(screen.getByText('완료했어요')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: '실행 취소' }));
  expect(screen.getByRole('checkbox', { name: '여권 사진 찾기 완료' })).not.toBeChecked();
  expect(useData.getState().view.items[0]).toMatchObject({ is_archived: false, done_at: null });
});

test('연달아 완료하면 마지막 항목만 되돌린다', async () => {
  add('여권 사진 찾기');
  add('우유 사기');
  await open();
  await complete('여권 사진 찾기');
  await complete('우유 사기');

  await fireEvent.press(screen.getByRole('button', { name: '실행 취소' }));
  expect(screen.getByText('우유 사기')).toBeOnTheScreen();
  expect(screen.queryByText('여권 사진 찾기')).toBeNull();
});

test('지운 항목을 실행 취소로 되살린다', async () => {
  const { id } = add('여권 사진 찾기');
  await open();
  await act(async () =>
    fireGestureHandler(getByGestureTestId('item-swipe'), [
      { translationX: 0 },
      { translationX: -200 },
      { translationX: -200 },
    ]),
  );
  await act(async () => jest.advanceTimersByTime(200));
  expect(screen.queryByText('여권 사진 찾기')).toBeNull();
  expect(screen.getByText('삭제했어요')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: '실행 취소' }));
  expect(screen.getByText('여권 사진 찾기')).toBeOnTheScreen();
  expect(useData.getState().view.items.map((i) => i.id)).toEqual([id]);
});

test('입력창으로 추가한 항목의 자리로 스크롤한다', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
  add('여권 사진 찾기');
  await open();
  await fireEvent.changeText(screen.getByLabelText('할 일 추가…'), '우유 사기');
  await fireEvent.press(screen.getByRole('button', { name: '추가' }));

  expect(screen.getByText('우유 사기')).toBeOnTheScreen();
  const { index } = scroll.mock.calls[0][0];
  const shown = screen.getAllByRole('checkbox').map((box) => box.props.accessibilityLabel);
  expect(shown[index]).toBe('우유 사기 완료');
});

test('카테고리를 보고 있으면 그 이름이 제목이 된다', async () => {
  const seoul = useData.getState().addCategory('서울 올라갔을 때');
  await open();
  expect(screen.getByRole('header', { name: '전체' })).toBeOnTheScreen();
  await act(() => useUi.getState().setView(seoul.id));
  expect(screen.getByRole('header', { name: '서울 올라갔을 때' })).toBeOnTheScreen();
});
