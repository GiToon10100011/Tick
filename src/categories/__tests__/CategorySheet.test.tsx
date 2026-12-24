import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useData } from '@/data/dataStore';
import { confirm } from '@/ui/confirm';
import { CategorySheet } from '../CategorySheet';

jest.mock('@/ui/confirm', () => ({ confirm: jest.fn() }));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const calls: string[] = [];
const onSelect = jest.fn((id: string | null) => void calls.push(`select ${id}`));
const onClose = jest.fn(() => void calls.push('close'));

beforeEach(() => {
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
  calls.length = 0;
  jest.clearAllMocks();
});

const add = (name: string) => useData.getState().addCategory(name);
const names = () => useData.getState().view.categories.map(({ name }) => name);
const field = () => screen.getByLabelText('카테고리 이름');
const enter = (text: string) => fireEvent(field(), 'submitEditing', { nativeEvent: { text } });
const row = (name: string) => screen.queryByRole('button', { name });

const open = (props: Partial<Parameters<typeof CategorySheet>[0]> = {}) =>
  render(
    <CategorySheet
      visible
      onClose={onClose}
      onSelect={onSelect}
      selected={null}
      allLabel="전체"
      {...props}
    />,
  );

test('입력하면 이름으로 걸러진다', async () => {
  add('서울 올라갔을 때');
  add('회사');
  await open();
  expect(row('전체')).toBeOnTheScreen();
  expect(row('회사')).toBeOnTheScreen();

  await fireEvent.changeText(field(), ' 서울 ');

  expect(row('서울 올라갔을 때')).toBeOnTheScreen();
  expect(row('회사')).toBeNull();
  expect(row('전체')).toBeNull();
});

test('영문 이름은 대소문자를 가리지 않고 찾는다', async () => {
  add('Work');
  await open();

  await fireEvent.changeText(field(), 'wo');

  expect(row('Work')).toBeOnTheScreen();
});

test('선택하면 알린 뒤 닫힌다', async () => {
  const work = add('회사');
  await open();

  await fireEvent.press(row('회사')!);

  expect(calls).toEqual([`select ${work.id}`, 'close']);
});

test.each(['전체', '미분류'] as const)('%s를 고르면 null을 알린다', async (allLabel) => {
  await open({ allLabel, selected: 'c1' });

  await fireEvent.press(row(allLabel)!);

  expect(calls).toEqual(['select null', 'close']);
});

test('지금 고른 것을 표시한다', async () => {
  const work = add('회사');
  await open({ selected: work.id });

  expect(screen.getByRole('button', { name: '회사', selected: true })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: '전체', selected: false })).toBeOnTheScreen();
});

test('새 이름을 입력하면 만들기 행이 나오고, 만들면 바로 고른다', async () => {
  add('회사');
  await open();
  expect(screen.queryByText(/만들기$/)).toBeNull();

  await fireEvent.changeText(field(), ' 서울 올라갔을 때 ');
  await fireEvent.press(row("'서울 올라갔을 때' 만들기")!);

  expect(names()).toEqual(['회사', '서울 올라갔을 때']);
  expect(calls).toEqual([`select ${useData.getState().view.categories[1].id}`, 'close']);
});

test('이미 있는 이름이면 만들기 행이 나오지 않는다', async () => {
  add('회사');
  await open();

  await fireEvent.changeText(field(), '회사');

  expect(row('회사')).toBeOnTheScreen();
  expect(row("'회사' 만들기")).toBeNull();
});

test('만들 수 없는 이름은 이유를 알려 준다', async () => {
  await open();

  await fireEvent.changeText(field(), '가'.repeat(31));
  expect(screen.getByText('30자까지 쓸 수 있어요')).toBeOnTheScreen();
  expect(screen.queryByText(/만들기$/)).toBeNull();

  await fireEvent.changeText(field(), '미분류');
  expect(screen.getByText('쓸 수 없는 이름이에요')).toBeOnTheScreen();
});

test('Enter는 맨 위의 결과를 고르고, 결과가 없으면 새로 만든다', async () => {
  const work = add('회사');
  add('회사 회식');
  await open();

  await fireEvent.changeText(field(), '회사');
  await enter('회사');
  expect(calls).toEqual([`select ${work.id}`, 'close']);

  await fireEvent.changeText(field(), '서울');
  await enter('서울');
  expect(names()).toEqual(['회사', '회사 회식', '서울']);
});

// 마지막 글자가 화면에 반영되기 전에 Enter가 먼저 와도 입력칸에 있던 이름을 쓴다.
test('치자마자 Enter를 눌러도 입력칸에 있던 이름으로 고르거나 만든다', async () => {
  add('회사');
  const meeting = add('회의');
  await open();

  await fireEvent.changeText(field(), '회');
  await enter('회의');
  expect(calls).toEqual([`select ${meeting.id}`, 'close']);

  await fireEvent.changeText(field(), '서');
  await enter('서울');
  expect(names()).toEqual(['회사', '회의', '서울']);
});

test('이름이 똑같은 것이 맨 위에 온다', async () => {
  add('회사 회식');
  const work = add('회사');
  await open();

  await fireEvent.changeText(field(), '회사');
  await enter('회사');

  expect(calls).toEqual([`select ${work.id}`, 'close']);
});

test('아무것도 입력하지 않고 Enter를 누르면 아무 일도 없다', async () => {
  add('회사');
  await open();

  await enter('');

  expect(calls).toEqual([]);
  expect(names()).toEqual(['회사']);
});

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

test('목록에서 이름을 바꾼다', async () => {
  add('장보기');
  await open({ manage: true });

  await press('장보기 이름 변경');
  await fireEvent.changeText(screen.getByDisplayValue('장보기'), '마트');
  await press('저장');

  expect(names()).toEqual(['마트']);
  expect(row('마트')).toBeOnTheScreen();
  expect(row('장보기')).toBeNull();
  // 하나 고쳤다고 목록이 닫히거나 카테고리를 옮기지 않는다.
  expect(calls).toEqual([]);
});

test('목록에서 지우면 항목은 전체에 남는다', async () => {
  const shopping = add('장보기');
  useData.getState().addItem({ text: '우유 사기', kind: 'todo', category_id: shopping.id });
  jest.mocked(confirm).mockResolvedValue(true);
  await open({ manage: true });

  await press('장보기 삭제');

  expect(confirm).toHaveBeenCalledWith(
    expect.objectContaining({ title: "'장보기' 카테고리를 삭제할까요?" }),
  );
  expect(names()).toEqual([]);
  expect(row('장보기')).toBeNull();
  expect(useData.getState().view.items).toEqual([
    expect.objectContaining({ text: '우유 사기', category_id: null }),
  ]);
  expect(calls).toEqual([]);
});

test('확인창에서 취소하면 그대로다', async () => {
  add('장보기');
  jest.mocked(confirm).mockResolvedValue(false);
  await open({ manage: true });

  await press('장보기 삭제');

  expect(confirm).toHaveBeenCalledTimes(1);
  expect(names()).toEqual(['장보기']);
});

test('분류를 고르는 목록에는 수정과 삭제가 없다', async () => {
  add('장보기');
  await open({ allLabel: '미분류' });

  expect(row('장보기')).toBeOnTheScreen();
  expect(row('장보기 이름 변경')).toBeNull();
  expect(row('장보기 삭제')).toBeNull();
});

test('이름을 고치는 중에 카테고리가 지워져도 목록이 남는다', async () => {
  const shopping = add('장보기');
  await open({ manage: true });
  await press('장보기 이름 변경');

  await act(() => useData.getState().deleteCategory(shopping.id));

  expect(screen.queryByDisplayValue('장보기')).toBeNull();
  expect(row('전체')).toBeOnTheScreen();
});
