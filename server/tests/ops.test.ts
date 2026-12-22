import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';

import type { PGlite } from '@electric-sql/pglite';

import type { Category, Item, Op } from '../../src/data/types.ts';
import { applyOp, BadOp } from '../ops.ts';
import {
  addCategory,
  addTodo,
  addUser,
  category,
  createDb,
  deleteItem,
  getRow,
  insertItem,
  item,
  patchItem,
} from './helpers.ts';

describe('applyOp', () => {
  let db: PGlite;
  let me: string;
  let other: string;

  before(async () => {
    db = await createDb();
    me = await addUser(db);
    other = await addUser(db);
  });
  after(() => db.close());

  test('기기에서 만든 항목을 그대로 저장한다', async () => {
    const categoryId = await addCategory(db, me);
    const row = item(me, { category_id: categoryId, is_archived: true, done_at: '2026-04-07T01:00:00.000Z' });
    await applyOp(db, me, insertItem(row));

    const saved = await getRow<Item>(db, 'todos', row.id);
    assert.equal(saved?.user_id, me);
    assert.equal(saved.text, '을지로 카페 이름 적어 두기');
    assert.equal(saved.kind, 'memo');
    assert.equal(saved.category_id, categoryId);
    assert.equal(saved.is_archived, true);
    assert.deepEqual(saved.created_at, new Date('2026-04-06T03:00:00.000Z'));
    assert.deepEqual(saved.done_at, new Date('2026-04-07T01:00:00.000Z'));
  });

  test('본문의 user_id를 바꿔도 내 것으로 저장된다', async () => {
    const row = item(other);
    await applyOp(db, me, insertItem(row));
    assert.equal((await getRow<Item>(db, 'todos', row.id))?.user_id, me);
  });

  test('같은 insert를 두 번 보내도 1건', async () => {
    const row = item(me);
    await applyOp(db, me, insertItem(row));
    await applyOp(db, me, insertItem({ ...row, text: '다시 보낸 글' }));

    const { rows } = await db.query<Item>('select text from todos where id = $1', [row.id]);
    assert.deepEqual(rows, [{ text: '을지로 카페 이름 적어 두기' }]);
  });

  test('남의 항목은 바뀌지 않는다', async () => {
    const theirs = await addTodo(db, other);
    await applyOp(db, me, patchItem(theirs, { text: '바꿔치기' }));
    await applyOp(db, me, insertItem(item(me, { id: theirs, text: '덮어쓰기' })));
    await applyOp(db, me, deleteItem(theirs));

    const saved = await getRow<Item>(db, 'todos', theirs);
    assert.equal(saved?.text, '여권 사진 찾기');
    assert.equal(saved.user_id, other);
  });

  test('내 항목은 지워진다', async () => {
    const id = await addTodo(db, me);
    await applyOp(db, me, deleteItem(id));
    assert.equal(await getRow(db, 'todos', id), undefined);
  });

  test('삭제된 항목의 patch는 되살리지 않는다', async () => {
    const id = await addTodo(db, me);
    await applyOp(db, me, deleteItem(id));
    await applyOp(db, me, patchItem(id, { text: '늦게 도착한 수정' }));
    assert.equal(await getRow(db, 'todos', id), undefined);
  });

  test('사라졌거나 남의 카테고리면 미분류로 저장한다', async () => {
    const mine = await addCategory(db, me);
    for (const categoryId of [randomUUID(), await addCategory(db, other)]) {
      const row = item(me, { category_id: categoryId });
      await applyOp(db, me, insertItem(row));
      const inserted = await getRow<Item>(db, 'todos', row.id);
      assert.equal(inserted?.category_id, null);
      assert.equal(inserted.text, '을지로 카페 이름 적어 두기');

      const id = await addTodo(db, me, mine);
      await applyOp(db, me, patchItem(id, { text: '고친 글', category_id: categoryId }));
      const patched = await getRow<Item>(db, 'todos', id);
      assert.equal(patched?.category_id, null);
      assert.equal(patched.text, '고친 글');
    }
  });

  test('허용한 컬럼은 모두 바뀐다', async () => {
    const id = await addTodo(db, me);
    const categoryId = await addCategory(db, me);
    await applyOp(
      db,
      me,
      patchItem(id, {
        text: '여권 사진 찾음',
        kind: 'memo',
        category_id: categoryId,
        is_archived: true,
        done_at: '2026-04-07T01:00:00.000Z',
      }),
    );
    const saved = await getRow<Item>(db, 'todos', id);
    assert.equal(saved?.text, '여권 사진 찾음');
    assert.equal(saved.kind, 'memo');
    assert.equal(saved.category_id, categoryId);
    assert.equal(saved.is_archived, true);
    assert.deepEqual(saved.done_at, new Date('2026-04-07T01:00:00.000Z'));
  });

  test('허용하지 않은 컬럼이 있으면 하나도 바꾸지 않는다', async () => {
    const id = await addTodo(db, me);
    const forbidden: Record<string, string>[] = [
      { user_id: other },
      { id: randomUUID() },
      { created_at: '2020-01-01T00:00:00.000Z' },
      { 'text = text, user_id': other },
      { constructor: 'x' },
    ];
    for (const extra of forbidden) {
      const op = patchItem(id, { text: '바뀌면 안 됨', ...extra } as Partial<Item>);
      await assert.rejects(applyOp(db, me, op), BadOp, JSON.stringify(extra));
    }
    assert.equal((await getRow<Item>(db, 'todos', id))?.text, '여권 사진 찾기');
  });

  test('카테고리를 추가하고 고치고 지운다', async () => {
    const row = category(other);
    const base = { table: 'categories', id: row.id } as const;
    await applyOp(db, me, { ...base, opId: randomUUID(), type: 'insert', row });
    const saved = await getRow<Category>(db, 'categories', row.id);
    assert.equal(saved?.user_id, me);
    assert.equal(saved.name, '부산 내려갔을 때');
    assert.equal(saved.position, 2);

    const patch = { name: '제주도', position: 0 };
    await applyOp(db, me, { ...base, opId: randomUUID(), type: 'patch', patch });
    const patched = await getRow<Category>(db, 'categories', row.id);
    assert.equal(patched?.name, '제주도');
    assert.equal(patched.position, 0);

    await applyOp(db, me, { ...base, opId: randomUUID(), type: 'delete' });
    assert.equal(await getRow(db, 'categories', row.id), undefined);
  });

  test('저장할 수 없는 값은 BadOp', async () => {
    const id = await addTodo(db, me);
    const categoryId = await addCategory(db, me);
    const bad: Record<string, unknown> = {
      '모르는 종류': patchItem(id, { kind: 'note' as 'memo' }),
      '빈 본문': patchItem(id, { text: null as unknown as string }),
      'uuid가 아닌 id': deleteItem('local_1712345678'),
      '날짜가 아닌 날짜': patchItem(id, { done_at: '어제' }),
      '없는 날짜': patchItem(id, { done_at: '2026-02-30T00:00:00Z' }),
      'NUL 문자': patchItem(id, { text: '앞\u0000뒤' }),
      '객체 값': patchItem(id, { text: { a: 1 } as unknown as string }),
      '바꿀 것이 없는 patch': patchItem(id, {}),
      'patch가 없음': { ...patchItem(id, {}), patch: undefined },
      'row가 없음': { ...insertItem(item(me)), row: null },
      '작성일이 없는 insert': insertItem({ ...item(me), created_at: undefined as unknown as string }),
      '31자 카테고리 이름': {
        opId: randomUUID(),
        table: 'categories',
        id: categoryId,
        type: 'patch',
        patch: { name: '가'.repeat(31) },
      },
      '모르는 테이블': { ...deleteItem(id), table: 'auth."user"' },
      '물려받은 이름의 테이블': { ...deleteItem(id), table: 'constructor' },
      '모르는 작업': { ...deleteItem(id), type: 'truncate' },
      'id가 없음': { ...deleteItem(id), id: undefined },
      null: null,
      문자열: 'delete',
    };
    for (const [name, op] of Object.entries(bad)) {
      await assert.rejects(applyOp(db, me, op as Op), BadOp, name);
    }
    assert.equal((await getRow<Item>(db, 'todos', id))?.text, '여권 사진 찾기');
  });

  test('DB 장애는 잘못된 입력으로 바꾸지 않는다', async () => {
    const down = { query: () => Promise.reject(new Error('connect ECONNREFUSED')) };
    await assert.rejects(applyOp(down, me, deleteItem(randomUUID())), (error) => {
      assert.ok(!(error instanceof BadOp));
      return true;
    });
  });
});
