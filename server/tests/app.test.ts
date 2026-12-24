import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';

import type { PGlite } from '@electric-sql/pglite';
import type { SealedLiveQuery } from '@neon/realtime/client';

import type { Item, Snapshot } from '../../src/data/types.ts';
import { createApp, type AppDeps } from '../app.ts';
import {
  addCategory,
  addTodo,
  addUser,
  createDb,
  deleteItem,
  getRow,
  insertItem,
  item,
  patchItem,
} from './helpers.ts';

const WEB = 'http://localhost:8081';
const PROXY = 'proxy-secret';

describe('API', () => {
  let db: PGlite;
  let me: string;
  let other: string;

  before(async () => {
    db = await createDb();
    me = await addUser(db);
    other = await addUser(db);
  });
  after(() => db.close());

  // 세션은 쿠키에 사용자 ID를 그대로 넣어 흉내 낸다. 나머지는 실제 구성요소다.
  function api(changes: Partial<AppDeps> = {}) {
    return createApp({
      db,
      getUserId: async (headers) => headers.get('cookie')?.replace('session=', '') ?? null,
      authHandler: async () => new Response('better-auth'),
      seal: async (userId) => [{ capability: `sealed:${userId}` } as SealedLiveQuery<unknown>],
      webOrigin: WEB,
      proxySecret: PROXY,
      ...changes,
    });
  }
  const as = (userId: string) => ({ Cookie: `session=${userId}`, 'X-Tick-User': userId });
  const post = (body: unknown, headers: Record<string, string>) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

  test('로그인이 없으면 snapshot · ops · live가 401', async () => {
    const id = await addTodo(db, me);
    const noSession = { 'X-Tick-User': me };
    const responses = [
      await api().request('/api/snapshot', { headers: noSession }),
      await api().request('/api/ops', post(deleteItem(id), noSession)),
      await api().request('/api/live', post('', noSession)),
    ];
    for (const response of responses) {
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { message: '다시 로그인해 주세요.' });
    }
    assert.ok(await getRow(db, 'todos', id));
  });

  test('X-Tick-User가 다르거나 없으면 401', async () => {
    const id = await addTodo(db, me);
    for (const headers of [{ ...as(me), 'X-Tick-User': other }, { Cookie: `session=${me}` }]) {
      assert.equal((await api().request('/api/snapshot', { headers })).status, 401);
      assert.equal((await api().request('/api/ops', post(deleteItem(id), headers))).status, 401);
      assert.equal((await api().request('/api/live', post('', headers))).status, 401);
    }
    assert.ok(await getRow(db, 'todos', id));
  });

  test('보낸 항목이 snapshot에 같은 모양으로 온다', async () => {
    const user = await addUser(db);
    const categoryId = await addCategory(db, user);
    const row = item(user, { category_id: categoryId });
    const saved = await api().request('/api/ops', post(insertItem(row), as(user)));
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), { ok: true });

    const response = await api().request('/api/snapshot', { headers: as(user) });
    assert.equal(response.status, 200);
    const snapshot = (await response.json()) as Snapshot;
    assert.deepEqual(snapshot.items, [row]);
    assert.equal(snapshot.categories.length, 1);
    assert.deepEqual(Object.keys(snapshot.categories[0] ?? {}).sort(), [
      'created_at',
      'id',
      'name',
      'position',
      'user_id',
    ]);
  });

  test('남의 항목은 보이지도 바뀌지도 않는다', async () => {
    const user = await addUser(db);
    await addCategory(db, other);
    const theirs = await addTodo(db, other);
    for (const op of [patchItem(theirs, { text: '바꿔치기' }), deleteItem(theirs)]) {
      const response = await api().request('/api/ops', post(op, as(user)));
      assert.deepEqual(await response.json(), { ok: true });
    }
    assert.equal((await getRow<Item>(db, 'todos', theirs))?.text, '여권 사진 찾기');

    const response = await api().request('/api/snapshot', { headers: as(user) });
    assert.deepEqual(await response.json(), { items: [], categories: [] });
  });

  test('1,037개도 전부 온다', async () => {
    const user = await addUser(db);
    await db.query(
      `insert into todos (user_id, text) select $1, '할 일 ' || n from generate_series(1, 1037) n`,
      [user],
    );
    const response = await api().request('/api/snapshot', { headers: as(user) });
    assert.equal(((await response.json()) as Snapshot).items.length, 1037);
  });

  test('live는 로그인한 사용자의 쿼리를 돌려준다', async () => {
    const response = await api().request('/api/live', post('', as(me)));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { queries: [{ capability: `sealed:${me}` }] });
  });

  test('잘못된 값이나 JSON이 아닌 본문은 400', async () => {
    const id = await addTodo(db, me);
    const bodies = [patchItem(id, { kind: 'note' as 'memo' }), deleteItem('local_1'), '{"opId":', ''];
    for (const body of bodies) {
      const response = await api().request('/api/ops', post(body, as(me)));
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), { message: '저장할 수 없는 내용입니다.' });
    }
  });

  test('256KB를 넘는 본문은 413', async () => {
    const row = item(me, { text: 'a'.repeat(256 * 1024) });
    const response = await api().request('/api/ops', post(insertItem(row), as(me)));
    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { message: '내용이 너무 길어 저장할 수 없습니다.' });

    // 길이를 알리지 않고 나눠 보내도 막는다.
    const streamed = new Request('http://localhost/api/ops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...as(me) },
      body: new Blob([JSON.stringify(insertItem(row))]).stream(),
      duplex: 'half',
    } as RequestInit);
    assert.equal((await api().request(streamed)).status, 413);
    assert.equal(await getRow(db, 'todos', row.id), undefined);
  });

  test('DB 장애는 500이고 내용이 응답이나 로그에 남지 않는다', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    const failure = Object.assign(new Error('connection terminated'), {
      code: '57P01',
      detail: 'Failing row contains (비밀 메모)',
    });
    const down = { query: () => Promise.reject(failure) };
    const requests = [
      api({ db: down }).request('/api/snapshot', { headers: as(me) }),
      api({ db: down }).request('/api/ops', post(deleteItem(randomUUID()), as(me))),
      // 세션을 확인하지 못한 것이지 로그아웃된 것이 아니다.
      api({ getUserId: () => Promise.reject(failure) }).request('/api/snapshot', { headers: as(me) }),
    ];
    for (const response of await Promise.all(requests)) {
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), {
        message: '서버에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.',
      });
    }
    assert.equal(log.mock.callCount(), 3);
    const logged = JSON.stringify(log.mock.calls.map((call) => call.arguments));
    assert.match(logged, /57P01/);
    assert.doesNotMatch(logged, /비밀 메모/);
  });

  test('/api/auth는 로그인 없이 Better Auth로 가고 쿠키를 모두 돌려준다', async () => {
    const headers = new Headers([
      ['Set-Cookie', 'token=1; HttpOnly'],
      ['Set-Cookie', 'cache=2; HttpOnly'],
    ]);
    const app = api({
      authHandler: async (request) =>
        new Response(`${request.method} ${new URL(request.url).pathname} ${await request.text()}`, {
          headers,
        }),
    });
    const response = await app.request('/api/auth/sign-in/email', post('본문', { Origin: WEB }));
    assert.equal(await response.text(), 'POST /api/auth/sign-in/email 본문');
    assert.deepEqual(response.headers.getSetCookie(), ['token=1; HttpOnly', 'cache=2; HttpOnly']);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), WEB);
  });

  test('Vercel을 거친 인증 요청만 방문자 IP를 넘긴다', async () => {
    const seen = async (headers: Record<string, string>) => {
      let passed = new Headers();
      const authHandler = async (request: Request) => {
        passed = request.headers;
        return new Response('ok');
      };
      await api({ authHandler }).request('/api/auth/sign-in/email', post('본문', headers));
      assert.equal(passed.get('X-Tick-Proxy'), null, '비밀값은 넘기지 않는다');
      return passed.get('X-Tick-Client-IP');
    };
    const visitor = { 'X-Real-IP': '203.0.113.7' };
    const forged = { 'X-Tick-Client-IP': '198.51.100.9' };

    assert.equal(await seen({ ...visitor, 'X-Tick-Proxy': PROXY }), '203.0.113.7');
    assert.equal(await seen({ ...visitor, ...forged, 'X-Tick-Proxy': PROXY }), '203.0.113.7');
    // Function 주소로 바로 들어온 요청은 IP를 꾸며 낼 수 있으므로 믿지 않는다.
    assert.equal(await seen({ ...visitor, ...forged }), null);
    assert.equal(await seen({ ...visitor, ...forged, 'X-Tick-Proxy': `${PROXY}x` }), null);
    assert.equal(await seen({ ...visitor, 'X-Tick-Proxy': '' }), null);
    assert.equal(await seen({ ...forged, 'X-Tick-Proxy': PROXY }), null);
  });

  test('웹 앱 주소에만 쿠키와 X-Tick-User를 허용한다', async () => {
    const preflight = (origin: string) =>
      api().request('/api/ops', {
        method: 'OPTIONS',
        headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
      });
    const allowed = await preflight(WEB);
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), WEB);
    assert.equal(allowed.headers.get('Access-Control-Allow-Credentials'), 'true');
    assert.match(allowed.headers.get('Access-Control-Allow-Headers') ?? '', /X-Tick-User/);

    const denied = await preflight('https://evil.example');
    assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
  });

  test('모든 응답에 Cache-Control: private, no-store가 있다', async (t) => {
    t.mock.method(console, 'error', () => {});
    const down = { query: () => Promise.reject(new Error('down')) };
    const cached = async () =>
      new Response('ok', { headers: { 'Cache-Control': 'public, max-age=60' } });
    const responses: [number, Response][] = [
      [200, await api().request('/api/snapshot', { headers: as(me) })],
      [200, await api().request('/api/live', post('', as(me)))],
      [200, await api({ authHandler: cached }).request('/api/auth/get-session')],
      [204, await api().request('/api/ops', { method: 'OPTIONS', headers: { Origin: WEB } })],
      [400, await api().request('/api/ops', post('{', as(me)))],
      [401, await api().request('/api/snapshot')],
      [404, await api().request('/api/unknown', { headers: as(me) })],
      [404, await api().request('/')],
      [500, await api({ db: down }).request('/api/snapshot', { headers: as(me) })],
    ];
    for (const [status, response] of responses) {
      assert.equal(response.status, status);
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store', String(status));
    }
  });
});
