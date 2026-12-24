import { createHash, timingSafeEqual } from 'node:crypto';

import type { SealedLiveQuery } from '@neon/realtime/client';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';

import type { Category, Item, Op, Snapshot } from '../src/data/types.ts';
import type { Db } from './db.ts';
import { applyOp, BadOp } from './ops.ts';

export interface AppDeps {
  db: Db;
  /** 세션이 없으면 null, 확인하지 못했으면 예외 */
  getUserId(headers: Headers): Promise<string | null>;
  authHandler(request: Request): Promise<Response>;
  seal(userId: string): Promise<SealedLiveQuery<unknown>[]>;
  webOrigin: string;
  /** Vercel이 /api 요청에 붙이는 비밀값 */
  proxySecret: string;
}

const MAX_OP_BYTES = 256 * 1024;

/** snapshot과 live가 같은 행을 보도록 함께 쓴다. */
export const ITEMS_SQL = `select id, user_id, text, kind, category_id, is_archived, created_at, done_at
  from public.todos where user_id = $1::uuid`;
export const CATEGORIES_SQL = `select id, user_id, name, position, created_at
  from public.categories where user_id = $1::uuid`;

/** 로그인 제한이 접속자를 구분할 때 쓴다. 이 파일만 값을 정한다. */
export const CLIENT_IP_HEADER = 'x-tick-client-ip';
const PROXY_HEADER = 'x-tick-proxy';

export function createApp({
  db,
  getUserId,
  authHandler,
  seal,
  webOrigin,
  proxySecret,
}: AppDeps) {
  const app = new Hono<{ Variables: { userId: string } }>();

  app.use(async (c, next) => {
    await next();
    c.header('Cache-Control', 'private, no-store');
  });
  app.use(
    cors({
      origin: webOrigin,
      credentials: true,
      allowHeaders: ['Content-Type', 'X-Tick-User'],
      allowMethods: ['GET', 'POST'],
    }),
  );

  app.all('/api/auth/*', (c) => authHandler(withClientIp(c.req.raw, proxySecret)));

  // 여기부터는 로그인이 필요하다. 기기에 남은 다른 계정의 작업이 섞이지 않도록 사용자도 맞춰 본다.
  app.use('/api/*', async (c, next) => {
    const userId = await getUserId(c.req.raw.headers);
    if (userId === null || c.req.header('X-Tick-User') !== userId) {
      return c.json({ message: '다시 로그인해 주세요.' }, 401);
    }
    c.set('userId', userId);
    await next();
  });

  app.get('/api/snapshot', async (c) => {
    const params = [c.get('userId')];
    const [items, categories] = await Promise.all([
      db.query<Item>(ITEMS_SQL, params),
      db.query<Category>(CATEGORIES_SQL, params),
    ]);
    return c.json({ items: items.rows, categories: categories.rows } satisfies Snapshot);
  });

  app.post(
    '/api/ops',
    bodyLimit({
      maxSize: MAX_OP_BYTES,
      onError: (c) => c.json({ message: '내용이 너무 길어 저장할 수 없습니다.' }, 413),
    }),
    async (c) => {
      const op = await c.req.json<Op>().catch((error: unknown) => {
        throw error instanceof SyntaxError ? new BadOp('저장할 수 없는 내용입니다.') : error;
      });
      await applyOp(db, c.get('userId'), op);
      return c.json({ ok: true });
    },
  );

  app.post('/api/live', async (c) => c.json({ queries: await seal(c.get('userId')) }));

  app.notFound((c) => c.json({ message: '찾을 수 없는 주소입니다.' }, 404));
  app.onError((error, c) => {
    if (error instanceof BadOp) return c.json({ message: error.message }, 400);
    // pg 오류의 detail에는 글 내용이 들어 있으므로 통째로 남기지 않는다.
    console.error('요청 실패', c.req.method, c.req.path, {
      code: 'code' in error ? error.code : undefined,
      message: error.message,
    });
    return c.json({ message: '서버에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.' }, 500);
  });

  return app;
}

/**
 * Vercel을 거치면 Function에는 Vercel의 IP만 보여서 모두가 로그인 제한 하나를 나눠 쓰게 된다.
 * 비밀값으로 Vercel이 보낸 것을 확인했을 때만 Vercel이 적어 준 방문자 IP를 넘긴다.
 */
function withClientIp(request: Request, proxySecret: string) {
  const headers = new Headers(request.headers);
  const visitor = headers.get('x-real-ip');
  const trusted = sameSecret(headers.get(PROXY_HEADER) ?? '', proxySecret);
  headers.delete(PROXY_HEADER);
  headers.delete(CLIENT_IP_HEADER);
  if (trusted && visitor !== null) headers.set(CLIENT_IP_HEADER, visitor);
  return new Request(request, { headers });
}

/** 걸린 시간으로 비밀값을 짐작할 수 없게 비교한다. 해시는 길이를 맞추려고 쓴다. */
function sameSecret(given: string, expected: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}
