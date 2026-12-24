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
const snapshot = (...items: Item[]): Snapshot => ({ items, categories: [] });

test('메모와 보관된 항목은 뺀다', () => {
  const s = snapshot(
    item('1'),
    item('2', { kind: 'memo' }),
    item('3', { is_archived: true, done_at: '2026-12-20T00:00:00.000Z' }),
  );
  expect(toWidgetProps(s, 'dateAsc')).toEqual({ items: ['1'], total: 1 });
});

test('카테고리가 있는 할 일도 보인다', () => {
  expect(toWidgetProps(snapshot(item('1', { category_id: 'c1' })), 'dateAsc').items).toEqual(['1']);
});

test('다섯 개까지만 보내고 total은 남은 할 일 전체 수다', () => {
  const s = snapshot(...['1', '2', '3', '4', '5', '6', '7'].map((id) => item(id)));
  expect(toWidgetProps(s, 'dateAsc')).toEqual({ items: ['1', '2', '3', '4', '5'], total: 7 });
});

test('앱에서 고른 정렬 순서를 따른다', () => {
  const s = snapshot(
    item('2', { text: '나' }),
    item('1', { text: '다' }),
    item('3', { text: '가' }),
  );
  expect(toWidgetProps(s, 'dateAsc').items).toEqual(['다', '나', '가']);
  expect(toWidgetProps(s, 'dateDesc').items).toEqual(['가', '나', '다']);
  expect(toWidgetProps(s, 'nameAsc').items).toEqual(['가', '나', '다']);
});

test('줄바꿈은 공백으로 바꾼다', () => {
  const s = snapshot(item('1', { text: '우유 사기\n두부도\r\n\n계란' }));
  expect(toWidgetProps(s, 'dateAsc').items).toEqual(['우유 사기 두부도 계란']);
});

test('비면 빈 목록과 0을 보낸다', () => {
  expect(toWidgetProps(snapshot(), 'dateAsc')).toEqual({ items: [], total: 0 });
});
