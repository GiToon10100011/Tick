import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import type { Item, Snapshot } from '@/data/types';

import { syncWidgets } from '../syncWidgets';
import { TodoWidget } from '../TodoWidget';

// 네이티브 위젯 모듈은 테스트에 없다. 무엇을 보내는지만 본다.
jest.mock('../TodoWidget', () => ({ TodoWidget: { updateSnapshot: jest.fn() } }));
jest.mock('../MemoWidget', () => ({ MemoWidget: { updateSnapshot: jest.fn() } }));

const sent = TodoWidget.updateSnapshot as jest.Mock;

const item = (id: string, text: string, patch: Partial<Item> = {}): Item => ({
  id,
  user_id: 'u1',
  text,
  kind: 'todo',
  category_id: null,
  is_archived: false,
  created_at: `2026-12-${id}T00:00:00.000Z`,
  done_at: null,
  ...patch,
});
const view = (...items: Item[]): Snapshot => ({ items, categories: [] });
const milk = item('01', '우유 사기');
const book = item('02', '책 반납');

beforeAll(() => syncWidgets());
beforeEach(() => {
  useData.setState({ userId: null, view: view() });
  useUi.setState({ sortActive: 'dateAsc' });
  useData.setState({ userId: 'u1', view: view(milk, book) });
  sent.mockClear();
});

test('저장된 목록을 열기 전에는 보내지 않는다', () => {
  useData.setState({ userId: null, view: view() });
  sent.mockClear();
  useData.setState({ view: view() });
  useUi.setState({ sortActive: 'nameAsc' });
  expect(sent).not.toHaveBeenCalled();
});

test('할 일이 바뀌면 새 목록을 보낸다', () => {
  useData.setState({ view: view(book) });
  expect(sent.mock.calls).toEqual([[{ items: ['책 반납'], total: 1 }]]);
});

test('위젯에 보이는 내용이 같으면 다시 보내지 않는다', () => {
  useData.setState({ view: view(milk, book, item('03', '와이파이 비밀번호', { kind: 'memo' })) });
  expect(sent).not.toHaveBeenCalled();
});

test('정렬을 바꾸면 바뀐 순서로 보낸다', () => {
  useUi.setState({ sortActive: 'dateDesc' });
  expect(sent.mock.calls).toEqual([[{ items: ['책 반납', '우유 사기'], total: 2 }]]);
});

test('로그아웃하면 비운다', () => {
  useData.setState({ userId: null, view: view() });
  expect(sent.mock.calls).toEqual([[{ items: [], total: 0 }]]);
});
