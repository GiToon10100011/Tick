import type { SealedLiveQuery } from '@neon/realtime/client';
import { createRealtime, rawSql } from '@neon/realtime/server';

import type { Category, Item } from '../src/data/types.ts';
import { CATEGORIES_SQL, ITEMS_SQL } from './app.ts';

/** 봉인된 쿼리는 잠깐 쓰는 열쇠와 같다. 로그나 주소에 남기지 않는다. */
export function createSeal(secret: string, databaseUrl: string) {
  const realtime = createRealtime({ secret, db: new URL(databaseUrl).pathname.slice(1) });

  return (userId: string): Promise<SealedLiveQuery<unknown>[]> =>
    Promise.all([
      realtime.seal({ query: rawSql<Item>(ITEMS_SQL, [userId]) }),
      realtime.seal({ query: rawSql<Category>(CATEGORIES_SQL, [userId]) }),
    ]);
}
