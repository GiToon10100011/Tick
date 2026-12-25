import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { act } from 'react';
import { DynamicColorIOS } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { useData } from '@/data/dataStore';
import { dark, light } from '@/theme/tokens';
import { Composer } from '../Composer';
import { useUi } from '../uiStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));

const TODO = '할 일 추가…';
const MEMO = '메모 남기기…';

const realAdd = useData.getState().addItem;
let addItem: jest.Mock;

beforeEach(async () => {
  await AsyncStorage.clear();
  addItem = jest.fn(realAdd);
  useData.setState({ ...useData.getInitialState(), userId: 'u1', addItem }, true);
  useUi.setState(useUi.getInitialState(), true);
});

function swipe(translationX: number) {
  return act(async () => {
    fireGestureHandler(getByGestureTestId('compose-swipe'), [
      { translationX: 0 },
      { translationX },
      { translationX },
    ]);
  });
}

test('기기 글자를 최대로 키워도 안내 문구가 잘리지 않게 1.5배까지만 키운다', async () => {
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  expect(screen.getByLabelText(TODO)).toHaveProp('maxFontSizeMultiplier', 1.5);
  expect(screen.getByText(TODO, { includeHiddenElements: true })).toHaveProp('maxFontSizeMultiplier', 1.5);
});

test('글자색은 라이트와 다크 색을 함께 가져 쓰던 글도 화면 모드를 따라 바뀐다', async () => {
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  expect(screen.getByLabelText(TODO)).toHaveStyle({
    color: DynamicColorIOS({ light: light.title, dark: dark.title }),
  });
});

test('아이콘을 누르면 안내 문구가 바뀌고 글은 남는다', async () => {
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  await fireEvent.changeText(screen.getByLabelText(TODO), '여권 사진');

  await fireEvent.press(screen.getByRole('button', { name: '메모로 전환' }));

  expect(screen.getByLabelText(MEMO)).toHaveDisplayValue('여권 사진');
  expect(screen.getByRole('button', { name: '할 일로 전환' })).toBeOnTheScreen();
});

test('추가 버튼을 누르면 현재 모드와 카테고리로 한 번 저장되고 입력칸이 빈다', async () => {
  useUi.setState({ mode: 'memo', composeCategory: 'c1' });
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  await fireEvent.changeText(screen.getByLabelText(MEMO), '을지로 카페');

  await fireEvent.press(screen.getByRole('button', { name: '추가' }));

  expect(addItem).toHaveBeenCalledTimes(1);
  expect(addItem).toHaveBeenCalledWith({ text: '을지로 카페', kind: 'memo', category_id: 'c1' });
  expect(screen.getByLabelText(MEMO)).toHaveDisplayValue('');
});

test('빈 글이면 추가 버튼이 비활성', async () => {
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  expect(screen.getByRole('button', { name: '추가' })).toBeDisabled();

  await fireEvent.changeText(screen.getByLabelText(TODO), '  \n ');
  expect(screen.getByRole('button', { name: '추가' })).toBeDisabled();

  await fireEvent.changeText(screen.getByLabelText(TODO), '우유');
  expect(screen.getByRole('button', { name: '추가' })).toBeEnabled();
});

test('할 일은 Enter로 저장하고 메모는 Enter가 줄바꿈이다', async () => {
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  const input = screen.getByLabelText(TODO);
  expect(input).toHaveProp('submitBehavior', 'submit');
  await fireEvent.changeText(input, '우유');
  await fireEvent(input, 'submitEditing');
  expect(addItem).toHaveBeenCalledWith({ text: '우유', kind: 'todo', category_id: null });

  await fireEvent.press(screen.getByRole('button', { name: '메모로 전환' }));
  expect(screen.getByLabelText(MEMO)).toHaveProp('submitBehavior', 'newline');
});

test.each([60, -60])('입력창을 %d만큼 밀면 모드가 바뀌고 글은 남는다', async (x) => {
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  await fireEvent.changeText(screen.getByLabelText(TODO), '여권 사진');

  await swipe(x);

  expect(screen.getByLabelText(MEMO)).toHaveDisplayValue('여권 사진');
});

test('48보다 적게 밀면 모드가 그대로다', async () => {
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  await swipe(47);
  expect(screen.getByLabelText(TODO)).toBeOnTheScreen();
});

test('화면이 뒤에 있는 동안 받은 초점 요청은 앞으로 나온 뒤에 한 번 들어준다', async () => {
  const { focus } = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default;
  focus.mockClear();
  await render(<Composer active={false} />, { wrapper: GestureHandlerRootView });
  await act(async () => useUi.getState().focusComposer());
  expect(focus).not.toHaveBeenCalled();

  await screen.rerender(<Composer active />);
  expect(focus).toHaveBeenCalledTimes(1);

  await screen.rerender(<Composer active={false} />);
  await screen.rerender(<Composer active />);
  expect(focus).toHaveBeenCalledTimes(1);
});

test('분류를 고를 수 있을 때만 분류 칩을 보여 준다', async () => {
  const onPickCategory = jest.fn();
  await render(<Composer />, { wrapper: GestureHandlerRootView });
  expect(screen.queryByText('미분류')).toBeNull();

  await screen.rerender(<Composer onPickCategory={onPickCategory} />);
  await fireEvent.press(screen.getByText('미분류'));
  expect(onPickCategory).toHaveBeenCalledTimes(1);
});
