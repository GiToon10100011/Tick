import { AppState } from 'react-native';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import type { Item, Snapshot } from '@/data/types';

import { syncWidgets } from '../syncWidgets';
import { TodoWidget, type TodoWidgetProps } from '../TodoWidget';

// 네이티브 위젯 모듈은 테스트에 없다. 마지막으로 보낸 것을 기억하는 가짜 위젯으로 대신한다.
let mockSaved: { date: Date; props: TodoWidgetProps }[] = [];
jest.mock('../TodoWidget', () => ({
  TodoWidget: {
    getTimeline: jest.fn(async () => mockSaved),
    updateSnapshot: jest.fn((props) => {
      mockSaved = [{ date: new Date(0), props }];
    }),
  },
}));
jest.mock('../MemoWidget', () => ({ MemoWidget: { updateSnapshot: jest.fn() } }));

const sent = TodoWidget.updateSnapshot as jest.Mock;
const read = TodoWidget.getTimeline as jest.Mock;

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

const show = (...items: Item[]) =>
  useData.setState({ userId: 'u1', base: view(...items), view: view(...items), ops: [] });
const close = () => useData.setState({ userId: null, base: view(), view: view(), ops: [] });
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const props = (...items: Item[]) => ({
  items: items.map(({ id, text }) => ({ id, text })),
  total: items.length,
  done: [],
  last: '',
});
/** 위젯에서 동그라미를 눌러 완료한 것처럼 기록을 바꾼다. */
const checkOnWidget = (...ids: string[]) => {
  mockSaved = [
    { date: new Date(0), props: { ...mockSaved[0].props, done: ids, last: ids.at(-1) ?? '' } },
  ];
};
const saved = (id: string) => useData.getState().view.items.find((i) => i.id === id);

let comeBack: () => void;

beforeAll(() => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  syncWidgets();
  comeBack = () =>
    listen.mock.calls.forEach(([, onChange]) => (onChange as (s: string) => void)('active'));
});
beforeEach(async () => {
  close();
  useUi.setState({ sortActive: 'dateAsc' });
  show(milk, book);
  await settle();
  sent.mockClear();
  read.mockClear();
});

test('저장된 목록을 열기 전에는 읽지도 보내지도 않는다', async () => {
  close();
  await settle();
  sent.mockClear();
  read.mockClear();
  useData.setState({ view: view() });
  useUi.setState({ sortActive: 'nameAsc' });
  comeBack();
  await settle();
  expect(read).not.toHaveBeenCalled();
  expect(sent).not.toHaveBeenCalled();
});

test('할 일이 바뀌면 새 목록을 보낸다', async () => {
  show(book);
  await settle();
  expect(sent.mock.calls).toEqual([[props(book)]]);
});

test('위젯에 보이는 내용이 같으면 다시 보내지 않는다', async () => {
  show(milk, book, item('03', '와이파이 비밀번호', { kind: 'memo' }));
  comeBack();
  await settle();
  expect(sent).not.toHaveBeenCalled();
});

test('정렬을 바꾸면 바뀐 순서로 보낸다', async () => {
  useUi.setState({ sortActive: 'dateDesc' });
  await settle();
  expect(sent.mock.calls).toEqual([[props(book, milk)]]);
});

test('로그아웃하면 비운다', async () => {
  close();
  await settle();
  expect(sent.mock.calls).toEqual([[props()]]);
});

test('앱이 앞으로 나오면 위젯에서 완료한 할 일을 보관하고 새 목록을 보낸다', async () => {
  checkOnWidget('01');
  comeBack();
  await settle();
  expect(saved('01')).toMatchObject({ is_archived: true, done_at: expect.any(String) });
  expect(saved('02')).toMatchObject({ is_archived: false });
  expect(sent.mock.calls).toEqual([[props(book)]]);
});

test('목록이 바뀌어 보낼 때도 위젯에서 완료한 것을 먼저 반영한다', async () => {
  checkOnWidget('01');
  const bread = item('03', '빵 굽기');
  show(milk, book, bread);
  await settle();
  expect(saved('01')).toMatchObject({ is_archived: true });
  expect(sent).toHaveBeenLastCalledWith(props(book, bread));
});

test('이미 보관했거나 지운 할 일은 건드리지 않고 위젯 기록만 비운다', async () => {
  const before = item('01', '우유 사기', {
    is_archived: true,
    done_at: '2026-12-20T00:00:00.000Z',
  });
  show(before, book);
  await settle();
  sent.mockClear();
  checkOnWidget('01', '99');
  comeBack();
  await settle();
  expect(saved('01')).toEqual(before);
  expect(useData.getState().ops).toEqual([]);
  expect(sent.mock.calls).toEqual([[props(book)]]);
});

test('위젯 기록을 읽지 못해도 목록은 보낸다', async () => {
  read.mockRejectedValueOnce(new Error('읽기 실패'));
  show(book);
  await settle();
  expect(sent.mock.calls).toEqual([[props(book)]]);
});
