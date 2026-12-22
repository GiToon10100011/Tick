/**
 * Supabase의 계정 하나와 그 할 일을 Neon으로 한 번 옮긴다. Supabase는 읽기만 한다.
 *
 *   node --env-file=.env.neon-dev --env-file=.env.migrate scripts/migrate-from-supabase.ts
 *
 * .env.migrate: SUPABASE_DB_URL(대시보드 Connect → Session pooler), MIGRATE_EMAIL
 * 이메일, 본문, 비밀번호, 접속 주소는 출력하지 않는다.
 */
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';

import { hash } from 'bcryptjs';
import { Client, type ClientConfig } from 'pg';

import type { Db } from '../server/db.ts';

/** 그대로 보여 줘도 되는 안내. 다른 오류에는 본문이나 접속 주소가 섞일 수 있다. */
class Stop extends Error {}
class PasswordNeeded extends Stop {}

export async function copyFromSupabase(
  source: Db,
  target: Db,
  { email, newPasswordHash }: { email: string; newPasswordHash?: string },
): Promise<{ userId: string; todos: number; password: 'kept' | 'new' }> {
  const { user, todos } = await readOnly(source, async () => {
    const { rows } = await source.query<{
      id: string;
      email: string;
      password: string | null;
      verified: boolean;
    }>(
      `select id, lower(email) as email, encrypted_password as password,
              email_confirmed_at is not null as verified
       from auth.users where lower(email) = lower($1)`,
      [email],
    );
    const [found] = rows;
    if (!found || rows.length > 1) {
      throw new Stop('Supabase에서 이 이메일의 계정을 찾지 못했습니다.');
    }
    return { user: found, todos: await readTodos(source, found.id) };
  });

  // Google로만 가입한 계정에는 비밀번호가 없다.
  const kept = user.password?.startsWith('$2') ? user.password : null;
  const password = kept ?? newPasswordHash;
  if (!password) throw new PasswordNeeded('비밀번호가 없는 계정입니다. 새 비밀번호를 정해야 합니다.');

  await target.query('begin');
  try {
    const { rows: existing } = await target.query(
      'select 1 from auth."user" where id = $1 or email = $2',
      [user.id, user.email],
    );
    if (existing.length) throw new Stop('이 계정은 대상에 이미 있습니다. 아무것도 바꾸지 않았습니다.');

    await target.query(
      `insert into auth."user" (id, name, email, "emailVerified")
       values ($1, split_part($2, '@', 1), $2, $3)`,
      [user.id, user.email, user.verified],
    );
    await target.query(
      `insert into auth.account ("accountId", "providerId", "userId", password, "updatedAt")
       values ($1::text, 'credential', $1::uuid, $2, now())`,
      [user.id, password],
    );
    await target.query(
      `insert into public.todos (id, user_id, text, is_archived, created_at, done_at)
       select id, $1::uuid, text, is_archived, created_at, done_at
       from json_to_recordset($2::json) as t(
         id uuid, text text, is_archived boolean, created_at timestamptz, done_at timestamptz
       )`,
      [user.id, todos.data],
    );
    await target.query('commit');
  } catch (error) {
    await rollback(target);
    throw error;
  }
  return { userId: user.id, todos: todos.count, password: kept ? 'kept' : 'new' };
}

export async function compare(
  source: Db,
  target: Db,
  userId: string,
): Promise<{ source: number; target: number; same: boolean }> {
  const from = await readOnly(source, () => readTodos(source, userId));
  const to = await readOnly(target, () => readTodos(target, userId));
  return { source: from.count, target: to.count, same: from.data === to.data };
}

/** 날짜는 DB가 만든 문자열 그대로 둔다. JS Date를 거치면 마이크로초가 잘린다. */
async function readTodos(db: Db, userId: string) {
  const { rows } = await db.query<{ count: number; data: string }>(
    `select count(*)::int as count, coalesce(json_agg(t order by id), '[]')::text as data
     from (
       select id, text, is_archived, created_at, done_at from public.todos where user_id = $1
     ) t`,
    [userId],
  );
  return rows[0]!;
}

async function readOnly<T>(db: Db, read: () => Promise<T>) {
  await db.query('begin transaction read only');
  try {
    await db.query(`set local time zone 'UTC'`);
    // RLS에 가려진 행이 있으면 0건으로 보이는 대신 오류가 난다.
    await db.query('set local row_security = off');
    return await read();
  } finally {
    await rollback(db);
  }
}

/** 연결이 끊겨 실패하면 DB가 되돌린다. 원래 오류를 가리지 않는다. */
async function rollback(db: Db) {
  await db.query('rollback').catch(() => {});
}

async function main() {
  const { SUPABASE_DB_URL, MIGRATE_EMAIL, DATABASE_URL_UNPOOLED, NEON_BRANCH } = process.env;
  if (!SUPABASE_DB_URL || !MIGRATE_EMAIL) {
    throw new Stop('.env.migrate에 SUPABASE_DB_URL과 MIGRATE_EMAIL을 넣어 주세요.');
  }
  if (!DATABASE_URL_UNPOOLED || !NEON_BRANCH) {
    throw new Stop('DATABASE_URL_UNPOOLED와 NEON_BRANCH가 없습니다. --env-file을 확인해 주세요.');
  }
  // 주소에 sslmode가 있으면 아래 인증서 설정을 덮어쓴다.
  const sourceUrl = new URL(SUPABASE_DB_URL);
  sourceUrl.search = '';
  const ca = readFileSync(new URL('./supabase-root-2021.crt', import.meta.url), 'utf8');

  await connected({ connectionString: sourceUrl.href, ssl: { ca } }, (source) =>
    connected({ connectionString: DATABASE_URL_UNPOOLED }, async (target) => {
      console.log(`대상 브랜치: ${NEON_BRANCH}`);
      const copied = await copyFromSupabase(source, target, { email: MIGRATE_EMAIL }).catch(
        async (error: unknown) => {
          if (!(error instanceof PasswordNeeded)) throw error;
          const newPasswordHash = await hash(await askPassword(), 10);
          return copyFromSupabase(source, target, { email: MIGRATE_EMAIL, newPasswordHash });
        },
      );
      const password = copied.password === 'kept' ? '기존 비밀번호 유지' : '새 비밀번호';
      console.log(`할 일 ${copied.todos}개를 옮겼습니다. (${password})`);

      const result = await compare(source, target, copied.userId);
      console.log(`대조: Supabase ${result.source}개, Neon ${result.target}개`);
      if (!result.same) throw new Stop('내용이 서로 다릅니다.');
      console.log('내용이 모두 같습니다.');
    }),
  );
}

async function connected<T>(config: ClientConfig, work: (db: Db) => Promise<T>) {
  const client = new Client({ connectionTimeoutMillis: 15_000, ...config });
  // 쉬는 동안 끊기면 다음 쿼리가 실패한다. 여기서는 프로세스가 죽는 것만 막는다.
  client.on('error', () => {});
  await client.connect();
  try {
    return await work({
      query: async <R>(sql: string, params?: unknown[]) => {
        const { rows } = await client.query(sql, params);
        return { rows: rows as R[] };
      },
    });
  } finally {
    await client.end();
  }
}

async function askPassword() {
  if (!process.stdin.isTTY) {
    throw new Stop('비밀번호가 없는 계정입니다. 터미널에서 직접 실행해 새 비밀번호를 정해 주세요.');
  }
  const hidden = new Writable({ write: (_chunk, _encoding, done) => done() });
  const terminal = createInterface({ input: process.stdin, output: hidden, terminal: true });
  const ask = async (label: string) => {
    process.stdout.write(label);
    const answer = await terminal.question('');
    process.stdout.write('\n');
    return answer;
  };
  try {
    const password = await ask('새 비밀번호 (8~128자, 화면에 보이지 않음): ');
    if (password.length < 8 || password.length > 128) {
      throw new Stop('비밀번호는 8~128자여야 합니다.');
    }
    if (password !== (await ask('한 번 더: '))) throw new Stop('두 비밀번호가 다릅니다.');
    return password;
  } finally {
    terminal.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    const { code, name } = error as { code?: string; name?: string };
    console.error(error instanceof Stop ? error.message : `실패했습니다. (${code ?? name})`);
    process.exitCode = 1;
  }
}
