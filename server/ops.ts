import type { Op } from '../src/data/types.ts';
import type { Db } from './db.ts';

/** 다시 보내도 저장할 수 없는 작업. 메시지는 사용자에게 보인다. */
export class BadOp extends Error {}

type Value = string | number | boolean | null;
type Values = Record<string, Value>;

// SQL에 들어가는 이름은 여기 적힌 것뿐이다. 요청에서 온 이름은 이 목록과 비교만 한다.
const COLUMNS = {
  todos: {
    insert: ['text', 'kind', 'category_id', 'is_archived', 'created_at', 'done_at'],
    patch: ['text', 'kind', 'category_id', 'is_archived', 'done_at'],
  },
  categories: {
    insert: ['name', 'position', 'created_at'],
    patch: ['name', 'position'],
  },
} as const;

/** `op`는 요청 본문이므로 타입과 다를 수 있다. */
export async function applyOp(db: Db, userId: string, op: Op): Promise<void> {
  if (!isObject(op) || typeof op.id !== 'string') throw invalid();
  if (op.table !== 'todos' && op.table !== 'categories') throw invalid();

  try {
    if (op.type === 'delete') {
      await db.query(`delete from public.${op.table} where id = $1 and user_id = $2`, [
        op.id,
        userId,
      ]);
      return;
    }
    const values = readValues(op);
    const write = op.type === 'insert' ? insert : patch;
    try {
      await write(db, userId, op, values);
    } catch (error) {
      // 그 사이 지워진 카테고리 때문에 글을 잃지 않도록 미분류로 저장한다.
      if (!isMissingCategory(error)) throw error;
      await write(db, userId, op, { ...values, category_id: null });
    }
  } catch (error) {
    throw isInvalidValue(error) ? invalid() : error;
  }
}

async function insert(db: Db, userId: string, op: Op, values: Values) {
  const columns = Object.keys(values);
  await db.query(
    `insert into public.${op.table} (id, user_id, ${columns.join(', ')})
     values ($1, $2, ${columns.map((_, i) => `$${i + 3}`).join(', ')})
     on conflict (id) do nothing`,
    [op.id, userId, ...Object.values(values)],
  );
}

async function patch(db: Db, userId: string, op: Op, values: Values) {
  const columns = Object.keys(values);
  await db.query(
    `update public.${op.table} set ${columns.map((name, i) => `${name} = $${i + 3}`).join(', ')}
     where id = $1 and user_id = $2`,
    [op.id, userId, ...Object.values(values)],
  );
}

function readValues(op: Op): Values {
  if (op.type === 'insert') {
    const row: unknown = op.row;
    if (!isObject(row)) throw invalid();
    // user_id는 세션에서만 온다. 나머지 모르는 이름은 무시한다.
    return Object.fromEntries(
      COLUMNS[op.table].insert.map((name) => [name, readValue(row[name] ?? null)]),
    );
  }
  if (op.type !== 'patch') throw invalid();

  const changes: unknown = op.patch;
  if (!isObject(changes)) throw invalid();
  const allowed: readonly string[] = COLUMNS[op.table].patch;
  const names = Object.keys(changes);
  if (names.length === 0 || names.some((name) => !allowed.includes(name))) throw invalid();
  return Object.fromEntries(names.map((name) => [name, readValue(changes[name])]));
}

function readValue(value: unknown): Value {
  if (value === null) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  throw invalid();
}

function invalid() {
  return new BadOp('저장할 수 없는 내용입니다.');
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isMissingCategory(error: unknown) {
  return isObject(error) && error.code === '23503' && error.constraint === 'todos_category_fk';
}

/** 값 자체가 잘못된 오류. 22xxx는 형식, 23502는 빈 값, 23514는 check 위반이다. */
function isInvalidValue(error: unknown) {
  if (!isObject(error) || typeof error.code !== 'string') return false;
  return error.code.startsWith('22') || error.code === '23502' || error.code === '23514';
}
