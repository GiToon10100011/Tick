import { applyOps, flush, sendable } from '@/data/outbox';
import type { Category, Item, Op, SendResult, Snapshot } from '@/data/types';

const item = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  user_id: 'u1',
  text: `글 ${id}`,
  kind: 'todo',
  category_id: null,
  is_archived: false,
  created_at: '2026-04-07T00:00:00.000Z',
  done_at: null,
  ...over,
});
const category = (id: string): Category => ({
  id,
  user_id: 'u1',
  name: `분류 ${id}`,
  position: 0,
  created_at: '2026-04-07T00:00:00.000Z',
});
const insert = (opId: string, id: string): Op => ({
  opId,
  table: 'todos',
  id,
  type: 'insert',
  row: item(id),
});
const patch = (opId: string, id: string, change: Partial<Item>): Op => ({
  opId,
  table: 'todos',
  id,
  type: 'patch',
  patch: change,
});
const remove = (opId: string, id: string, table: Op['table'] = 'todos'): Op => ({
  opId,
  table,
  id,
  type: 'delete',
});

/** 정해 둔 답을 차례로 돌려주고, 보낸 작업을 순서대로 적어 둔다. */
function sender(answers: Record<string, SendResult>) {
  const sent: string[] = [];
  const send = async (op: Op): Promise<SendResult> => {
    sent.push(op.opId);
    return answers[op.opId] ?? { status: 'ok' };
  };
  return { sent, send };
}

describe('flush', () => {
  test('네트워크 오류에서 멈추고 나머지를 보존한다', async () => {
    const { sent, send } = sender({ '2': { status: 'retry' } });

    const result = await flush([insert('1', 'a'), insert('2', 'b'), insert('3', 'c')], send);

    expect(result).toEqual({ done: ['1'], rejected: {}, stopped: true });
    expect(sent).toEqual(['1', '2']);
  });

  test('거절된 작업은 표시만 하고 다음 항목을 계속한다', async () => {
    const { send } = sender({ '1': { status: 'reject', message: '저장할 수 없는 내용입니다.' } });

    const result = await flush([insert('1', 'a'), insert('2', 'b')], send);

    expect(result).toEqual({
      done: ['2'],
      rejected: { '1': '저장할 수 없는 내용입니다.' },
      stopped: false,
    });
  });

  test('거절된 항목의 뒤 작업은 보내지 않는다', async () => {
    const { sent, send } = sender({ '1': { status: 'reject', message: '거절' } });

    const result = await flush([insert('1', 'x'), patch('2', 'x', { text: '고침' })], send);

    expect(sent).toEqual(['1']);
    expect(result.done).toEqual([]);
    expect(result.rejected).toEqual({ '1': '거절' });
  });

  test('error가 이미 있는 작업과 그 항목의 작업은 건너뛴다', async () => {
    const { sent, send } = sender({});
    const rejected: Op = { ...insert('1', 'x'), error: '거절' };

    const result = await flush(
      [rejected, patch('2', 'x', { text: '고침' }), insert('3', 'y')],
      send,
    );

    expect(sent).toEqual(['3']);
    expect(result).toEqual({ done: ['3'], rejected: {}, stopped: false });
  });

  test('쌓인 순서대로 보낸다', async () => {
    const { sent, send } = sender({});

    await flush([insert('1', 'a'), patch('2', 'a', { text: '고침' }), remove('3', 'a')], send);

    expect(sent).toEqual(['1', '2', '3']);
  });
});

describe('sendable', () => {
  test('거절된 작업과 그 항목의 뒤 작업을 빼고 고른다', () => {
    const rejected: Op = { ...insert('1', 'x'), error: '거절' };

    const ops = sendable([rejected, patch('2', 'x', { text: '고침' }), insert('3', 'y')]);

    expect(ops.map((op) => op.opId)).toEqual(['3']);
  });

  test('id가 같아도 표가 다르면 막지 않는다', () => {
    const rejected: Op = { ...insert('1', 'x'), error: '거절' };

    const ops = sendable([rejected, remove('2', 'x', 'categories')]);

    expect(ops.map((op) => op.opId)).toEqual(['2']);
  });
});

describe('applyOps', () => {
  const base = (): Snapshot => ({
    items: [item('a', { category_id: 'c1' }), item('b')],
    categories: [category('c1'), category('c2')],
  });

  test('추가 · 수정 · 삭제를 순서대로 반영한다', () => {
    const next = applyOps(base(), [
      insert('1', 'n'),
      patch('2', 'n', { text: '고친 글' }),
      remove('3', 'b'),
    ]);

    expect(next.items.map((i) => [i.id, i.text])).toEqual([
      ['a', '글 a'],
      ['n', '고친 글'],
    ]);
  });

  test('이미 있는 id를 추가하면 중복되지 않는다', () => {
    const next = applyOps(base(), [insert('1', 'a')]);

    expect(next.items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(next.items[0].category_id).toBe('c1');
  });

  test('없는 항목의 수정은 무시한다', () => {
    const next = applyOps(base(), [patch('1', '없음', { text: '고침' })]);

    expect(next).toEqual(base());
  });

  test('카테고리를 삭제하면 그 안의 항목은 미분류로 남는다', () => {
    const next = applyOps(base(), [remove('1', 'c1', 'categories')]);

    expect(next.categories.map((c) => c.id)).toEqual(['c2']);
    expect(next.items.map((i) => [i.id, i.category_id])).toEqual([
      ['a', null],
      ['b', null],
    ]);
  });

  test('서버가 거절한 작업도 화면에는 남긴다', () => {
    const next = applyOps(base(), [{ ...insert('1', 'n'), error: '거절' }]);

    expect(next.items.map((i) => i.id)).toEqual(['a', 'b', 'n']);
  });

  test('받은 객체를 바꾸지 않는다', () => {
    const before = base();

    applyOps(before, [
      insert('1', 'n'),
      patch('2', 'a', { text: '고침' }),
      remove('3', 'c1', 'categories'),
    ]);

    expect(before).toEqual(base());
  });
});
