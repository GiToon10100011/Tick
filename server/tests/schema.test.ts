import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';

import { applyMigrations } from '../migrate.ts';

const MIGRATIONS = fileURLToPath(new URL('../migrations', import.meta.url));

describe('스키마', () => {
  let db: PGlite;

  before(async () => {
    db = new PGlite();
    await applyMigrations(db, MIGRATIONS);
  });
  after(() => db.close());

  async function addUser() {
    const id = randomUUID();
    await db.query(
      'insert into auth."user" (id, name, email, "emailVerified") values ($1, $2, $3, true)',
      [id, '시험', `${id}@example.com`],
    );
    return id;
  }

  async function addCategory(userId: string, name = '서울 올라갔을 때') {
    const { rows } = await db.query<{ id: string }>(
      'insert into categories (user_id, name) values ($1, $2) returning id',
      [userId, name],
    );
    return rows[0]!.id;
  }

  async function addTodo(userId: string, categoryId: string | null = null) {
    const { rows } = await db.query<{ id: string }>(
      'insert into todos (user_id, text, category_id) values ($1, $2, $3) returning id',
      [userId, '여권 사진 찾기', categoryId],
    );
    return rows[0]!.id;
  }

  test('kind는 todo와 memo만', async () => {
    const user = await addUser();
    const insert = (kind: string) =>
      db.query('insert into todos (user_id, text, kind) values ($1, $2, $3)', [user, '글', kind]);

    await insert('todo');
    await insert('memo');
    await assert.rejects(insert('note'), { code: '23514' });
  });

  test('남의 카테고리는 지정할 수 없다', async () => {
    const [mine, other] = [await addUser(), await addUser()];
    const othersCategory = await addCategory(other);
    const todo = await addTodo(mine);

    await assert.rejects(addTodo(mine, othersCategory), { code: '23503' });
    await assert.rejects(
      db.query('update todos set category_id = $1 where id = $2', [othersCategory, todo]),
      { code: '23503' },
    );
  });

  test('카테고리를 지우면 항목은 미분류로 남는다', async () => {
    const user = await addUser();
    const category = await addCategory(user);
    const todo = await addTodo(user, category);

    await db.query('delete from categories where id = $1', [category]);

    const { rows } = await db.query('select user_id, category_id from todos where id = $1', [todo]);
    assert.deepEqual(rows, [{ user_id: user, category_id: null }]);
  });

  test('카테고리 이름은 1~30자', async () => {
    const user = await addUser();

    await addCategory(user, '가');
    await addCategory(user, '가'.repeat(30));
    await assert.rejects(addCategory(user, '   '), { code: '23514' });
    await assert.rejects(addCategory(user, '가'.repeat(31)), { code: '23514' });
  });

  test('수정하면 updated_at이 갱신된다', async () => {
    const user = await addUser();
    // 트리거는 update에만 걸리므로, 옛 시각은 insert로 넣는다.
    const { rows: old } = await db.query<{ id: string }>(
      `insert into todos (user_id, text, updated_at) values ($1, '옛 글', '2020-01-01') returning id`,
      [user],
    );

    await db.query(`update todos set text = '새 글' where id = $1`, [old[0]!.id]);

    const { rows } = await db.query<{ recent: boolean }>(
      `select updated_at > now() - interval '1 minute' as recent from todos where id = $1`,
      [old[0]!.id],
    );
    assert.deepEqual(rows, [{ recent: true }]);
  });

  test('사용자를 지우면 항목과 카테고리도 지워진다', async () => {
    const [leaving, staying] = [await addUser(), await addUser()];
    await addTodo(leaving, await addCategory(leaving));
    await addTodo(staying, await addCategory(staying));

    await db.query('delete from auth."user" where id = $1', [leaving]);

    const { rows } = await db.query(
      `select
         (select count(*)::int from todos where user_id = $1) as leaving_todos,
         (select count(*)::int from categories where user_id = $1) as leaving_categories,
         (select count(*)::int from todos where user_id = $2) as staying_todos,
         (select count(*)::int from categories where user_id = $2) as staying_categories`,
      [leaving, staying],
    );
    assert.deepEqual(rows, [
      { leaving_todos: 0, leaving_categories: 0, staying_todos: 1, staying_categories: 1 },
    ]);
  });

  // 켜져 있으면 Neon Realtime이 구독을 거절한다. 권한은 API가 강제한다.
  test('todos와 categories에 RLS가 꺼져 있다', async () => {
    const { rows } = await db.query(
      `select relname, relrowsecurity from pg_class
       where oid in ('public.todos'::regclass, 'public.categories'::regclass) order by relname`,
    );
    assert.deepEqual(rows, [
      { relname: 'categories', relrowsecurity: false },
      { relname: 'todos', relrowsecurity: false },
    ]);
  });
});

describe('마이그레이션', () => {
  test('두 번 실행해도 결과가 같다', async () => {
    const db = new PGlite();
    try {
      assert.deepEqual(await applyMigrations(db, MIGRATIONS), ['001_auth.sql', '002_app.sql']);
      assert.deepEqual(await applyMigrations(db, MIGRATIONS), []);
    } finally {
      await db.close();
    }
  });

  test('실패한 파일은 흔적을 남기지 않는다', async () => {
    const db = new PGlite();
    const dir = await mkdtemp(join(tmpdir(), 'tick-migrate-'));
    try {
      await writeFile(join(dir, '001_ok.sql'), 'create table kept (id int);');
      await writeFile(join(dir, '002_bad.sql'), 'create table half (id int); select 1 / 0;');

      await assert.rejects(applyMigrations(db, dir), { code: '22012' });

      const { rows } = await db.query(
        `select to_regclass('public.kept') is not null as kept,
                to_regclass('public.half') is not null as half`,
      );
      assert.deepEqual(rows, [{ kept: true, half: false }]);

      // 고친 뒤 다시 실행하면 실패했던 파일만 적용된다.
      await writeFile(join(dir, '002_bad.sql'), 'create table half (id int);');
      assert.deepEqual(await applyMigrations(db, dir), ['002_bad.sql']);
    } finally {
      await rm(dir, { recursive: true });
      await db.close();
    }
  });

  // 남으면 다음 실행에서 같은 파일을 또 적용하다가 '이미 있음' 오류로 막힌다.
  test('기록하지 못한 파일은 적용도 취소된다', async () => {
    const db = new PGlite();
    const dir = await mkdtemp(join(tmpdir(), 'tick-migrate-'));
    try {
      // 파일이 자기 이름을 먼저 넣어, 뒤따르는 기록이 중복 키로 실패하게 한다.
      await writeFile(
        join(dir, '001_dup.sql'),
        `create table half (id int); insert into schema_migrations (name) values ('001_dup.sql');`,
      );

      await assert.rejects(applyMigrations(db, dir), { code: '23505' });

      const { rows } = await db.query(
        `select to_regclass('public.half') is not null as half,
                (select count(*)::int from schema_migrations) as recorded`,
      );
      assert.deepEqual(rows, [{ half: false, recorded: 0 }]);
    } finally {
      await rm(dir, { recursive: true });
      await db.close();
    }
  });
});
