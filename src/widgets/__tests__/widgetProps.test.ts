import type { Item, Snapshot } from '@/data/types';

import { toWidgetProps } from '../widgetProps';

const item = (id: string, patch: Partial<Item> = {}): Item => ({
  id,
  user_id: 'u1',
  text: id,
  kind: 'todo',
  category_id: null,
  is_archived: false,
  created_at: `2026-12-${id.padStart(2, '0')}T00:00:00.000Z`,
  done_at: null,
  ...patch,
});
const snapshot = (...items: Item[]): Snapshot => ({
  items,
  categories: [
    {
      id: 'c1',
      user_id: 'u1',
      name: '장보기',
      position: 0,
      created_at: '2026-12-01T00:00:00.000Z',
    },
  ],
});
const texts = (...args: Parameters<typeof toWidgetProps>) =>
  toWidgetProps(...args).items.map((i) => i.text);

test('메모와 보관된 항목은 뺀다', () => {
  const s = snapshot(
    item('1'),
    item('2', { kind: 'memo' }),
    item('3', { is_archived: true, done_at: '2026-12-20T00:00:00.000Z' }),
  );
  expect(toWidgetProps(s, 'dateAsc')).toEqual({
    items: [{ id: '1', text: '1' }],
    total: 1,
    done: [],
    last: '',
  });
});

test('카테고리가 있으면 이름을 함께 보낸다', () => {
  const s = snapshot(item('1', { category_id: 'c1' }), item('2', { category_id: '없는 카테고리' }));
  expect(toWidgetProps(s, 'dateAsc').items).toEqual([
    { id: '1', text: '1', category: '장보기' },
    { id: '2', text: '2' },
  ]);
});

test('스무 개까지만 보내고 total은 남은 할 일 전체 수다', () => {
  const ids = Array.from({ length: 25 }, (_, i) => String(i + 1));
  const props = toWidgetProps(snapshot(...ids.map((id) => item(id))), 'dateAsc');
  expect(props.items.map((i) => i.id)).toEqual(ids.slice(0, 20));
  expect(props.total).toBe(25);
});

test('앱에서 고른 정렬 순서를 따른다', () => {
  const s = snapshot(
    item('2', { text: '나' }),
    item('1', { text: '다' }),
    item('3', { text: '가' }),
  );
  expect(texts(s, 'dateAsc')).toEqual(['다', '나', '가']);
  expect(texts(s, 'dateDesc')).toEqual(['가', '나', '다']);
  expect(texts(s, 'nameAsc')).toEqual(['가', '나', '다']);
});

test('줄바꿈은 공백으로 바꾼다', () => {
  const s = snapshot(item('1', { text: '우유 사기\n두부도\r\n\n계란' }));
  expect(texts(s, 'dateAsc')).toEqual(['우유 사기 두부도 계란']);
});

test('비면 빈 목록과 0을 보낸다', () => {
  expect(toWidgetProps(snapshot(), 'dateAsc')).toEqual({
    items: [],
    total: 0,
    done: [],
    last: '',
  });
});
