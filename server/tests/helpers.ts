import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';

import type { Category, Item, Op } from '../../src/data/types.ts';
import { applyMigrations } from '../migrate.ts';

const MIGRATIONS = fileURLToPath(new URL('../migrations', import.meta.url));

export async function createDb() {
  const db = new PGlite();
  await applyMigrations(db, MIGRATIONS);
  return db;
}

export async function addUser(db: PGlite) {
  const id = randomUUID();
  await db.query(
    'insert into auth."user" (id, name, email, "emailVerified") values ($1, $2, $3, true)',
    [id, '시험', `${id}@example.com`],
  );
  return id;
}

export async function addCategory(db: PGlite, userId: string) {
  const id = randomUUID();
  await db.query('insert into categories (id, user_id, name) values ($1, $2, $3)', [
    id,
    userId,
    '서울 올라갔을 때',
  ]);
  return id;
}

export async function addTodo(db: PGlite, userId: string, categoryId: string | null = null) {
  const id = randomUUID();
  await db.query('insert into todos (id, user_id, text, category_id) values ($1, $2, $3, $4)', [
    id,
    userId,
    '여권 사진 찾기',
    categoryId,
  ]);
  return id;
}

export async function getRow<T>(db: PGlite, table: Op['table'], id: string) {
  const { rows } = await db.query<T>(`select * from ${table} where id = $1`, [id]);
  return rows[0];
}

export function item(userId: string, changes: Partial<Item> = {}): Item {
  return {
    id: randomUUID(),
    user_id: userId,
    text: '을지로 카페 이름 적어 두기',
    kind: 'memo',
    category_id: null,
    is_archived: false,
    created_at: '2026-04-06T03:00:00.000Z',
    done_at: null,
    ...changes,
  };
}

export function category(userId: string, changes: Partial<Category> = {}): Category {
  return {
    id: randomUUID(),
    user_id: userId,
    name: '부산 내려갔을 때',
    position: 2,
    created_at: '2026-04-06T03:00:00.000Z',
    ...changes,
  };
}

export const insertItem = (row: Item): Op => ({
  opId: randomUUID(),
  table: 'todos',
  id: row.id,
  type: 'insert',
  row,
});

export const patchItem = (id: string, patch: Partial<Item>): Op => ({
  opId: randomUUID(),
  table: 'todos',
  id,
  type: 'patch',
  patch,
});

export const deleteItem = (id: string): Op => ({
  opId: randomUUID(),
  table: 'todos',
  id,
  type: 'delete',
});
