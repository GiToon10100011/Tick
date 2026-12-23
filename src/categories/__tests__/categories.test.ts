import { useData } from '@/data/dataStore';
import { selectActive } from '@/data/selectors';
import type { Category } from '@/data/types';
import { moveCategory, sortCategories, validateName } from '../categories';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));

const category = (id: string, over: Partial<Category> = {}): Category => ({
  id,
  user_id: 'u1',
  name: id,
  position: 0,
  created_at: '2026-12-01T00:00:00.000Z',
  ...over,
});

const ids = (list: { id: string }[]) => list.map(({ id }) => id);

describe('sortCategories', () => {
  test('position, 만든 시각, id 순서로 늘어놓는다', () => {
    const list = [
      category('d', { position: 1 }),
      category('c', { created_at: '2026-12-02T00:00:00.000Z' }),
      category('b'),
      category('a'),
    ];

    expect(ids(sortCategories(list))).toEqual(['a', 'b', 'c', 'd']);
  });

  test('받은 목록은 바꾸지 않는다', () => {
    const list = [category('b', { position: 1 }), category('a')];

    sortCategories(list);

    expect(ids(list)).toEqual(['b', 'a']);
  });

  test('만든 시각의 표기가 달라도 시각으로 비교한다', () => {
    const list = [
      category('late', { created_at: '2026-12-01T10:00:00+09:00' }),
      category('early', { created_at: '2026-12-01T00:30:00.000Z' }),
    ];

    expect(ids(sortCategories(list))).toEqual(['early', 'late']);
  });
});

describe('validateName', () => {
  const others = [category('c1', { name: '회사' })];

  test.each([
    ['', '이름을 입력해 주세요'],
    ['   ', '이름을 입력해 주세요'],
    ['가'.repeat(31), '30자까지 쓸 수 있어요'],
    ['회사', '이미 있는 카테고리예요'],
    ['  회사 ', '이미 있는 카테고리예요'],
    ['전체', '쓸 수 없는 이름이에요'],
    [' 미분류 ', '쓸 수 없는 이름이에요'],
  ])('%j은 쓸 수 없다', (name, message) => {
    expect(validateName(name, others)).toBe(message);
  });

  test.each(['서울 올라갔을 때', '가'.repeat(30), ` ${'가'.repeat(30)} `])('%j은 쓸 수 있다', (name) => {
    expect(validateName(name, others)).toBeNull();
  });
});

describe('moveCategory', () => {
  test('position이 모두 0이어도 순서를 바꿀 수 있다', () => {
    const list = [category('a'), category('b'), category('c')];

    // b, a, c가 되도록 0부터 다시 매기고 바뀐 것만 돌려준다.
    expect(moveCategory(list, 'b', -1)).toEqual([
      { id: 'a', position: 1 },
      { id: 'c', position: 2 },
    ]);
  });

  test('이미 차례대로 매겨져 있으면 자리를 바꾼 둘만 돌려준다', () => {
    const list = [
      category('c', { position: 2 }),
      category('a', { position: 0 }),
      category('b', { position: 1 }),
    ];

    expect(moveCategory(list, 'a', 1)).toEqual([
      { id: 'b', position: 0 },
      { id: 'a', position: 1 },
    ]);
  });

  test('끝에서 더 옮기거나 없는 것을 옮기면 바꾸지 않는다', () => {
    const list = [category('a'), category('b')];

    expect(moveCategory(list, 'a', -1)).toEqual([]);
    expect(moveCategory(list, 'b', 1)).toEqual([]);
    expect(moveCategory(list, 'x', 1)).toEqual([]);
  });
});

test('카테고리를 지워도 항목은 전체에 남는다', () => {
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
  const seoul = useData.getState().addCategory('서울 올라갔을 때');
  useData.getState().addItem({ text: '친구 만나기', kind: 'todo', category_id: seoul.id });

  useData.getState().deleteCategory(seoul.id);

  const { view } = useData.getState();
  expect(view.categories).toEqual([]);
  expect(selectActive(view, { view: null, filter: 'all', sort: 'dateAsc' })).toEqual([
    expect.objectContaining({ text: '친구 만나기', category_id: null }),
  ]);
});
