import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';

import { PGlite } from '@electric-sql/pglite';
import { compare as matches, hash } from 'bcryptjs';

import { compare, copyFromSupabase } from '../../scripts/migrate-from-supabase.ts';
import type { Db } from '../db.ts';
import { addTodo, addUser, createDb } from './helpers.ts';

const PASSWORD = '지금 쓰는 비밀번호';

describe('Supabase에서 옮기기', () => {
  let source: PGlite;
  let target: PGlite;

  before(async () => {
    [source, target] = await Promise.all([createSupabase(), createDb()]);
  });
  after(() => Promise.all([source.close(), target.close()]));

  async function addAccount(password: string | null = PASSWORD) {
    const id = randomUUID();
    const email = `${id}@example.com`;
    // Supabase는 같은 bcrypt를 $2a$로 표시한다.
    const stored = password && (await hash(password, 4)).replace(/^\$2b\$/, '$2a$');
    await source.query(
      `insert into auth.users (id, email, encrypted_password, email_confirmed_at)
       values ($1, $2, $3, now())`,
      [id, email, stored],
    );
    return { id, email };
  }

  async function addSourceTodo(userId: string, text = '여권 사진 찾기') {
    const id = randomUUID();
    await source.query('insert into public.todos (id, user_id, text) values ($1, $2, $3)', [
      id,
      userId,
      text,
    ]);
    return id;
  }

  async function passwordHash(userId: string) {
    const { rows } = await target.query<{ password: string }>(
      `select password from auth.account
       where "userId" = $1::uuid and "accountId" = $2 and "providerId" = 'credential'`,
      [userId, userId],
    );
    return rows[0]!.password;
  }

  async function count(userId: string) {
    const { rows } = await target.query<{ users: number; todos: number }>(
      `select (select count(*)::int from auth."user" where id = $1) as users,
              (select count(*)::int from public.todos where user_id = $1) as todos`,
      [userId],
    );
    return rows[0]!;
  }

  test('ID, 본문, 완료 여부, 날짜가 그대로다', async () => {
    const { id: userId, email } = await addAccount();
    const [open, done] = [randomUUID(), randomUUID()];
    await source.query(
      `insert into public.todos (id, user_id, text, is_archived, created_at, done_at) values
         ($1, $3, '여권 사진 찾기', false, '2026-04-07 10:00:01.123456+09', null),
         ($2, $3, E'"따옴표" | 줄\\n바꿈', true, '2026-04-08 02:00:00+00', '2026-04-09 03:04:05.654321+00')`,
      [open, done, userId],
    );

    const result = await copyFromSupabase(source, target, { email });

    assert.deepEqual(result, { userId, todos: 2, password: 'kept' });
    const { rows } = await target.query(
      `select id, text, kind, category_id, is_archived,
              (created_at at time zone 'UTC')::text as created_at,
              (done_at at time zone 'UTC')::text as done_at
       from public.todos where user_id = $1 order by todos.created_at`,
      [userId],
    );
    assert.deepEqual(rows, [
      {
        id: open,
        text: '여권 사진 찾기',
        kind: 'todo',
        category_id: null,
        is_archived: false,
        created_at: '2026-04-07 01:00:01.123456',
        done_at: null,
      },
      {
        id: done,
        text: '"따옴표" | 줄\n바꿈',
        kind: 'todo',
        category_id: null,
        is_archived: true,
        created_at: '2026-04-08 02:00:00',
        done_at: '2026-04-09 03:04:05.654321',
      },
    ]);
  });

  test('기존 비밀번호로 로그인할 수 있다', async () => {
    const { id, email } = await addAccount();

    await copyFromSupabase(source, target, { email });

    assert.equal(await matches(PASSWORD, await passwordHash(id)), true);
  });

  for (const [label, none] of [['null', null], ['빈 문자열', '']] as const) {
    test(`비밀번호가 없는 계정이면 새 비밀번호를 요구한다 (${label})`, async () => {
      const { id, email } = await addAccount(none);

      await assert.rejects(copyFromSupabase(source, target, { email }), /새 비밀번호/);
      assert.deepEqual(await count(id), { users: 0, todos: 0 });

      const newPasswordHash = await hash('새로 정한 비밀번호', 4);
      const result = await copyFromSupabase(source, target, { email, newPasswordHash });
      assert.deepEqual(result, { userId: id, todos: 0, password: 'new' });
      assert.equal(await passwordHash(id), newPasswordHash);
    });
  }

  test('원본에 없는 이메일이면 멈춘다', async () => {
    await assert.rejects(
      copyFromSupabase(source, target, { email: 'nobody@example.com' }),
      /계정을 찾지 못했습니다/,
    );
  });

  test('이미 옮긴 계정이면 멈춘다', async () => {
    const { id, email } = await addAccount();
    await addSourceTodo(id);
    await copyFromSupabase(source, target, { email });
    const added = await addTodo(target, id);
    await addSourceTodo(id, '나중에 쓴 글');

    await assert.rejects(copyFromSupabase(source, target, { email }), /이미/);

    assert.deepEqual(await count(id), { users: 1, todos: 2 });
    const { rows } = await target.query('select 1 from public.todos where id = $1', [added]);
    assert.equal(rows.length, 1);
  });

  test('중간에 실패하면 대상에 0건이다', async () => {
    const { id, email } = await addAccount();
    await addSourceTodo(id);
    const clash = await addSourceTodo(id);
    // 같은 ID가 이미 있어 할 일을 넣는 단계에서 실패한다.
    await target.query('insert into public.todos (id, user_id, text) values ($1, $2, $3)', [
      clash,
      await addUser(target),
      '다른 사람의 할 일',
    ]);

    await assert.rejects(copyFromSupabase(source, target, { email }), /todos_pkey/);

    assert.deepEqual(await count(id), { users: 0, todos: 0 });
  });

  test('다른 사용자의 데이터는 옮기지 않는다', async () => {
    const mine = await addAccount();
    const other = await addAccount();
    await addSourceTodo(mine.id);
    await addSourceTodo(other.id);

    const result = await copyFromSupabase(source, target, { email: mine.email });

    assert.equal(result.todos, 1);
    assert.deepEqual(await count(other.id), { users: 0, todos: 0 });
  });

  test('원본에 쓰지 않는다', async () => {
    const { id, email } = await addAccount();
    const statements: string[] = [];
    const recorded: Db = {
      query: (sql, params) => {
        statements.push(sql);
        return source.query(sql, params);
      },
    };

    await copyFromSupabase(recorded, target, { email });
    assert.equal(statements[0], 'begin transaction read only');

    statements.length = 0;
    await compare(recorded, target, id);
    assert.equal(statements[0], 'begin transaction read only');
  });

  test('권한이 모자라 행이 가려지면 0건으로 끝내지 않고 멈춘다', async () => {
    const { id, email } = await addAccount();
    await addSourceTodo(id);
    await source.exec('set role limited');
    try {
      await assert.rejects(copyFromSupabase(source, target, { email }), /row-level security/);
      await assert.rejects(compare(source, target, id), /row-level security/);
    } finally {
      await source.exec('reset role');
    }
    assert.deepEqual(await count(id), { users: 0, todos: 0 });
  });

  test('내용이 하나라도 다르면 compare가 same: false', async () => {
    const { id, email } = await addAccount();
    const todo = await addSourceTodo(id);
    await addSourceTodo(id, '을지로 카페');
    await copyFromSupabase(source, target, { email });
    await target.exec(`set time zone 'Asia/Seoul'`);

    assert.deepEqual(await compare(source, target, id), { source: 2, target: 2, same: true });

    await target.query(
      `update public.todos set created_at = created_at + interval '1 microsecond' where id = $1`,
      [todo],
    );
    assert.deepEqual(await compare(source, target, id), { source: 2, target: 2, same: false });
  });
});

/** Supabase가 미리 만들어 두는 것 가운데 001_init.sql과 이전에 필요한 것만 둔다. */
async function createSupabase() {
  const db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email varchar(255),
      encrypted_password varchar(255),
      email_confirmed_at timestamptz,
      created_at timestamptz default now()
    );
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    create publication supabase_realtime;
  `);
  await db.exec(
    await readFile(new URL('../../supabase/migrations/001_init.sql', import.meta.url), 'utf8'),
  );
  await db.exec(`
    create role limited;
    grant usage on schema auth, public to limited;
    grant select on all tables in schema auth, public to limited;
  `);
  return db;
}
