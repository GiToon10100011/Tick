import { createFetchSealed, createRemote, Unauthorized } from '@/data/remote';
import type { Op } from '@/data/types';

const op: Op = {
  opId: 'op-1',
  table: 'todos',
  id: 'a',
  type: 'patch',
  patch: { text: '고친 글' },
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const html = (status: number) =>
  new Response('<!doctype html><title>Tick</title>', {
    status,
    headers: { 'Content-Type': 'text/html' },
  });

function setup(answer: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const onUnauthorized = jest.fn();
  const deps = {
    baseUrl: 'https://api.example.com',
    userId: 'u1',
    authHeaders: async () => ({ Cookie: 'session=1' }),
    credentials: 'omit' as const,
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return answer(url, init);
    }) as unknown as typeof fetch,
  };
  const remote = createRemote({ ...deps, onUnauthorized, subscribe: () => () => {} });
  return { calls, onUnauthorized, remote, fetchSealed: createFetchSealed(deps) };
}

/** 응답하지 않는 서버. 요청이 취소될 때만 끝난다. */
const never = (_url: string, init: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });

afterEach(() => {
  jest.useRealTimers();
});

describe('send', () => {
  test('POST /api/ops로 보내고 X-Tick-User를 붙인다', async () => {
    const { calls, remote } = setup(() => json(200, { ok: true }));

    const result = await remote.send(op);

    expect(result).toEqual({ status: 'ok' });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.example.com/api/ops');
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.credentials).toBe('omit');
    expect(calls[0].init.headers).toEqual({
      Cookie: 'session=1',
      'Content-Type': 'application/json',
      'X-Tick-User': 'u1',
    });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      opId: 'op-1',
      table: 'todos',
      id: 'a',
      type: 'patch',
      patch: { text: '고친 글' },
    });
  });

  test('기기에만 남는 error는 보내지 않는다', async () => {
    const { calls, remote } = setup(() => json(200, { ok: true }));

    await remote.send({ ...op, error: '거절' });

    expect(JSON.parse(String(calls[0].init.body))).not.toHaveProperty('error');
  });

  test.each([401, 408, 429, 500, 503])('%i이면 나중에 다시 보낸다', async (status) => {
    const { remote } = setup(() => json(status, { message: '안내' }));

    expect(await remote.send(op)).toEqual({ status: 'retry' });
  });

  test.each([400, 404, 413])('%i이면 거절로 보고 서버의 이유를 남긴다', async (status) => {
    const { remote } = setup(() => json(status, { message: '저장할 수 없는 내용입니다.' }));

    expect(await remote.send(op)).toEqual({
      status: 'reject',
      message: '저장할 수 없는 내용입니다.',
    });
  });

  test('우리 서버의 답이 아닌 4xx는 거절로 보지 않는다', async () => {
    const { remote } = setup(() => html(403));

    expect(await remote.send(op)).toEqual({ status: 'retry' });
  });

  test('연결할 수 없으면 나중에 다시 보낸다', async () => {
    const { remote } = setup(() => Promise.reject(new TypeError('Network request failed')));

    expect(await remote.send(op)).toEqual({ status: 'retry' });
  });

  test('401이면 onUnauthorized를 한 번 부른다', async () => {
    const { onUnauthorized, remote } = setup(() => json(401, { message: '다시 로그인해 주세요.' }));

    await remote.send(op);

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['HTML', () => html(200)],
    ['다른 JSON', () => json(200, {})],
    ['ok가 false', () => json(200, { ok: false })],
    ['null', () => json(200, null)],
  ])('200이어도 { ok: true }가 아니면 나중에 다시 보낸다: %s', async (_name, answer) => {
    const { remote } = setup(answer);

    expect(await remote.send(op)).toEqual({ status: 'retry' });
  });

  test('15초 안에 응답이 없으면 중단하고 나중에 다시 보낸다', async () => {
    jest.useFakeTimers();
    const { calls, remote } = setup(never);
    const settled = jest.fn();

    const result = remote.send(op).then(settled);
    await jest.advanceTimersByTimeAsync(14_999);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await result;

    expect(settled).toHaveBeenCalledWith({ status: 'retry' });
    expect(calls[0].init.signal?.aborted).toBe(true);
  });

  test('응답을 받으면 타이머를 남기지 않는다', async () => {
    jest.useFakeTimers();
    const { remote } = setup(() => json(200, { ok: true }));

    await remote.send(op);

    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('fetchAll', () => {
  test('서버의 모든 항목과 카테고리를 가져온다', async () => {
    const { calls, remote } = setup(() => json(200, { items: [], categories: [] }));

    expect(await remote.fetchAll()).toEqual({ items: [], categories: [] });
    expect(calls[0].url).toBe('https://api.example.com/api/snapshot');
    expect(calls[0].init.method).toBe('GET');
    expect(calls[0].init.headers).toEqual({ Cookie: 'session=1', 'X-Tick-User': 'u1' });
  });

  test.each([
    ['HTML', () => html(200)],
    ['items가 배열이 아님', () => json(200, { items: {}, categories: [] })],
    ['categories가 없음', () => json(200, { items: [] })],
    ['서버 오류', () => json(500, { items: [], categories: [] })],
  ])('약속한 모양이 아니면 예외를 던진다: %s', async (_name, answer) => {
    const { remote } = setup(answer);

    await expect(remote.fetchAll()).rejects.toThrow();
  });

  test('401이면 onUnauthorized를 한 번 부르고 예외를 던진다', async () => {
    const { onUnauthorized, remote } = setup(() => json(401, { message: '다시 로그인해 주세요.' }));

    await expect(remote.fetchAll()).rejects.toThrow(Unauthorized);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

describe('fetchSealed', () => {
  test('POST /api/live에서 봉인 쿼리를 받는다', async () => {
    const queries = [{ capability: 'c', queryFingerprint: 'f', expiresAt: 1 }];
    const { calls, fetchSealed } = setup(() => json(200, { queries }));

    expect(await fetchSealed()).toEqual(queries);
    expect(calls[0].url).toBe('https://api.example.com/api/live');
    expect(calls[0].init.method).toBe('POST');
  });

  test('401이면 Unauthorized를 던진다', async () => {
    const { fetchSealed } = setup(() => json(401, { message: '다시 로그인해 주세요.' }));

    await expect(fetchSealed()).rejects.toThrow(Unauthorized);
  });

  test('쿼리 목록이 비었거나 없으면 예외를 던진다', async () => {
    await expect(setup(() => json(200, { queries: [] })).fetchSealed()).rejects.toThrow();
    await expect(setup(() => html(200)).fetchSealed()).rejects.toThrow();
  });
});
