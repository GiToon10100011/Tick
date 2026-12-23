import { selectActive, selectArchived } from '../selectors';
import type { Item, Snapshot } from '../types';

function item(id: string, over: Partial<Item> = {}): Item {
  return {
    id,
    user_id: 'u1',
    text: id,
    kind: 'todo',
    category_id: null,
    is_archived: false,
    created_at: '2026-04-07T03:00:00.000Z',
    done_at: null,
    ...over,
  };
}

const snapshot = (...items: Item[]): Snapshot => ({ items, categories: [] });
const ids = (items: Item[]) => items.map((i) => i.id);
const everything = { view: null, filter: 'all', sort: 'dateAsc' } as const;

describe('selectActive', () => {
  test('전체 보기에는 분류된 항목도 나온다', () => {
    const s = snapshot(item('a'), item('b', { category_id: 'seoul' }));
    expect(ids(selectActive(s, everything))).toEqual(['a', 'b']);
  });

  test('카테고리 보기에는 그 카테고리의 항목만 나온다', () => {
    const s = snapshot(
      item('a'),
      item('b', { category_id: 'seoul' }),
      item('c', { category_id: 'home' }),
    );
    expect(ids(selectActive(s, { ...everything, view: 'seoul' }))).toEqual(['b']);
  });

  test('종류로 거른다', () => {
    const s = snapshot(item('a'), item('b', { kind: 'memo' }));
    expect(ids(selectActive(s, { ...everything, filter: 'todo' }))).toEqual(['a']);
    expect(ids(selectActive(s, { ...everything, filter: 'memo' }))).toEqual(['b']);
  });

  test('보관된 항목은 빠진다', () => {
    const s = snapshot(item('a', { is_archived: true }), item('b'));
    expect(ids(selectActive(s, everything))).toEqual(['b']);
  });

  test('날짜순은 오래된 것부터, 최신순은 새 것부터', () => {
    const s = snapshot(
      item('new', { created_at: '2026-04-09T00:00:00.000Z' }),
      item('old', { created_at: '2026-04-07T00:00:00.000Z' }),
      item('mid', { created_at: '2026-04-08T00:00:00.000Z' }),
    );
    expect(ids(selectActive(s, everything))).toEqual(['old', 'mid', 'new']);
    expect(ids(selectActive(s, { ...everything, sort: 'dateDesc' }))).toEqual(['new', 'mid', 'old']);
  });

  test('시각은 적힌 모양이 달라도 실제 순서로 견준다', () => {
    const s = snapshot(
      item('later', { created_at: '2026-04-07T03:00:00.500Z' }),
      item('earlier', { created_at: '2026-04-07T03:00:00+00:00' }),
    );
    expect(ids(selectActive(s, everything))).toEqual(['earlier', 'later']);
  });

  test('이름순은 한글 순서를 따른다', () => {
    const s = snapshot(item('1', { text: '나비' }), item('2', { text: '가나' }));
    const names = selectActive(s, { ...everything, sort: 'nameAsc' }).map((i) => i.text);
    expect(names).toEqual(['가나', '나비']);
  });

  test('같은 시각이거나 같은 이름이면 id 순서로 고정된다', () => {
    const same = { text: '같음' };
    const s = snapshot(item('c', same), item('a', same), item('b', same));
    for (const sort of ['dateAsc', 'dateDesc', 'nameAsc'] as const) {
      expect(ids(selectActive(s, { ...everything, sort }))).toEqual(['a', 'b', 'c']);
    }
  });

  test('원래 목록의 순서를 바꾸지 않는다', () => {
    const s = snapshot(item('b'), item('a'));
    selectActive(s, everything);
    expect(ids(s.items)).toEqual(['b', 'a']);
  });
});

describe('selectArchived', () => {
  const archived = (id: string, over: Partial<Item>) => item(id, { is_archived: true, ...over });

  test('보관된 항목만 나온다', () => {
    const s = snapshot(item('a'), archived('b', {}));
    expect(ids(selectArchived(s, 'dateDesc'))).toEqual(['b']);
  });

  test('날짜는 완료한 시각으로, 없으면 만든 시각으로 견준다', () => {
    const s = snapshot(
      archived('done-late', { created_at: '2026-04-01T00:00:00.000Z', done_at: '2026-04-09T00:00:00.000Z' }),
      archived('no-done', { created_at: '2026-04-08T00:00:00.000Z' }),
      archived('done-early', { created_at: '2026-04-05T00:00:00.000Z', done_at: '2026-04-06T00:00:00.000Z' }),
    );
    expect(ids(selectArchived(s, 'dateDesc'))).toEqual(['done-late', 'no-done', 'done-early']);
  });
});
