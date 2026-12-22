import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Client } from 'pg';

import type { Db } from './db.ts';

/** 트랜잭션을 열기 때문에 연결 하나여야 한다. Pool을 넘기지 않는다. */
export interface MigrationDb extends Db {
  /** 여러 문장이 든 SQL을 한 번에 실행한다. */
  exec(sql: string): Promise<unknown>;
}

/** 아직 적용하지 않은 SQL 파일을 이름순으로 적용하고, 이번에 적용한 이름을 돌려준다. */
export async function applyMigrations(db: MigrationDb, dir: string): Promise<string[]> {
  await db.exec(`create table if not exists public.schema_migrations (
    name text primary key,
    applied_at timestamptz not null default now()
  )`);
  const { rows } = await db.query<{ name: string }>('select name from public.schema_migrations');
  const done = new Set(rows.map((row) => row.name));
  const files = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort();

  const applied: string[] = [];
  for (const name of files) {
    if (done.has(name)) continue;
    const sql = await readFile(join(dir, name), 'utf8');
    await db.exec('begin');
    try {
      await db.exec(sql);
      await db.query('insert into public.schema_migrations (name) values ($1)', [name]);
      await db.exec('commit');
    } catch (error) {
      await db.exec('rollback');
      throw error;
    }
    applied.push(name);
  }
  return applied;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const connectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString) throw new Error('DATABASE_URL_UNPOOLED가 없습니다.');
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const applied = await applyMigrations(
      {
        query: async <T>(sql: string, params?: unknown[]) => {
          const { rows } = await client.query(sql, params);
          return { rows: rows as T[] };
        },
        exec: (sql) => client.query(sql),
      },
      fileURLToPath(new URL('./migrations', import.meta.url)),
    );
    console.log(applied.length ? `적용: ${applied.join(', ')}` : '적용할 파일이 없습니다.');
  } finally {
    await client.end();
  }
}
