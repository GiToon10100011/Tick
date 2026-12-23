import { act, fireEvent, render, screen } from '@testing-library/react-native';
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

const checkbox = () => screen.getByRole('checkbox', { name: '여권 사진 찾기 완료' });

beforeEach(() => {
  jest.useFakeTimers();
  mockReducedMotion.mockReturnValue(false);
});
afterEach(() => jest.useRealTimers());

test('할 일은 본문으로 읽히는 체크박스와 날짜를 보여 준다', async () => {
  await render(<ItemRow item={todo} onArchive={() => {}} onOpen={() => {}} />);
  expect(checkbox()).not.toBeChecked();
  expect(screen.getByText('여권 사진 찾기')).toBeOnTheScreen();
  expect(screen.getByText('4월 7일')).toBeOnTheScreen();
});

test('메모는 체크박스 없이 두 줄까지만 보여 준다', async () => {
  await render(<ItemRow item={memo} onArchive={() => {}} onOpen={() => {}} />);
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.getByText('을지로 카페 이름')).toHaveProp('numberOfLines', 2);
});

test('카테고리 이름을 받으면 보여 준다', async () => {
  await render(<ItemRow item={todo} categoryName="서울 올라갔을 때" onArchive={() => {}} onOpen={() => {}} />);
  expect(screen.getByText('서울 올라갔을 때')).toBeOnTheScreen();
});

test('체크하면 200ms 뒤에 한 번만 완료한다', async () => {
  const onArchive = jest.fn();
  await render(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} />);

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
  await render(<ItemRow item={todo} onArchive={onArchive} onOpen={onOpen} />);

  await fireEvent.press(screen.getByText('여권 사진 찾기'));
  await act(() => jest.advanceTimersByTime(1000));

  expect(onOpen).toHaveBeenCalledWith(todo);
  expect(onArchive).not.toHaveBeenCalled();
});

test('체크박스를 누르면 열지 않는다', async () => {
  const onOpen = jest.fn();
  await render(<ItemRow item={todo} onArchive={() => {}} onOpen={onOpen} />);
  await fireEvent.press(checkbox());
  expect(onOpen).not.toHaveBeenCalled();
});

test('사라지는 동안 목록에서 빠져도 체크한 일은 완료한다', async () => {
  const onArchive = jest.fn();
  const { unmount } = await render(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} />);
  await fireEvent.press(checkbox());
  await unmount();
  jest.advanceTimersByTime(200);
  expect(onArchive).toHaveBeenCalledTimes(1);
});

test('동작 줄이기를 켰으면 기다리지 않고 완료한다', async () => {
  mockReducedMotion.mockReturnValue(true);
  const onArchive = jest.fn();
  await render(<ItemRow item={todo} onArchive={onArchive} onOpen={() => {}} />);
  await fireEvent.press(checkbox());
  expect(onArchive).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1000);
  expect(onArchive).toHaveBeenCalledTimes(1);
});
