import { attachDatabasePool } from '@neon/functions';
import { Pool } from 'pg';

export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  // 잠든 DB가 깨어나는 시간까지 기다린다.
  connectionTimeoutMillis: 10_000,
});
attachDatabasePool(pool);
