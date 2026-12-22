import type { SealedLiveQuery } from '@neon/realtime/client';

import { createLive, type LiveClient, type LiveSubscription } from '@/data/live';
import { Unauthorized } from '@/data/remote';

type Status = 'connecting' | 'live' | 'stale' | 'closed' | 'error';

class FakeSubscription implements LiveSubscription {
  renewed: string[] = [];
  renewError: Error | undefined;
  unsubscribed = false;
  private update: () => void = () => {};
  private change: (state: { status: Status }) => void = () => {};

  onUpdate(listener: () => void) {
    this.update = listener;
    return () => {};
  }
  onStateChange(listener: (state: { status: Status }) => void) {
    this.change = listener;
    return () => {};
  }
  async renew(query: SealedLiveQuery<unknown>) {
    if (this.renewError) throw this.renewError;
    this.renewed.push(query.capability);
  }
  unsubscribe() {
    this.unsubscribed = true;
    this.change({ status: 'closed' });
  }
  emitUpdate() {
    this.update();
  }
  emitState(status: Status) {
    this.change({ status });
  }
}

class FakeClient implements LiveClient {
  subscriptions: FakeSubscription[] = [];
  closed = false;

  subscribe() {
    const subscription = new FakeSubscription();
    this.subscriptions.push(subscription);
    return subscription;
  }
  close() {
    this.closed = true;
  }
  goLive() {
    this.subscriptions.forEach((s) => s.emitState('live'));
  }
}

/** 60초 동안 쓸 수 있는 봉인 쿼리 두 개(할 일, 카테고리). */
function sealed(round: number, issuedAt = Date.now()): SealedLiveQuery<unknown>[] {
  return ['items', 'categories'].map((name) => ({
    capability: `${name}-${round}`,
    queryFingerprint: name,
    issuedAt,
    expiresAt: issuedAt + 60_000,
  })) as SealedLiveQuery<unknown>[];
}

function setup(fetchSealed?: (round: number) => Promise<SealedLiveQuery<unknown>[]>) {
  const clients: FakeClient[] = [];
  const onChange = jest.fn();
  const onUnauthorized = jest.fn();
  let round = 0;
  const fetch = jest.fn(async () => {
    round += 1;
    return fetchSealed ? fetchSealed(round) : sealed(round);
  });
  const subscribe = createLive({
    fetchSealed: fetch,
    createClient: () => {
      const client = new FakeClient();
      clients.push(client);
      return client;
    },
    onUnauthorized,
  });
  return { clients, fetch, onChange, onUnauthorized, start: () => subscribe(onChange) };
}

const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

test('처음 연결되거나 변경이 오면 onChange를 부른다', async () => {
  const { clients, onChange, start } = setup();
  start();
  await wait(0);
  expect(onChange).not.toHaveBeenCalled();

  clients[0].subscriptions[0].emitUpdate();
  clients[0].subscriptions[1].emitUpdate();

  expect(onChange).toHaveBeenCalledTimes(2);
});

test('만료 10초 전에 새로 봉인해 renew한다', async () => {
  const { clients, fetch, start } = setup();
  start();
  await wait(0);
  clients[0].goLive();

  await wait(49_999);
  expect(fetch).toHaveBeenCalledTimes(1);
  await wait(1);

  expect(clients).toHaveLength(1);
  expect(clients[0].subscriptions.map((s) => s.renewed)).toEqual([['items-2'], ['categories-2']]);
  await wait(50_000);
  expect(clients[0].subscriptions[0].renewed).toEqual(['items-2', 'items-3']);
});

test('기기 시계가 서버와 달라도 봉인 쿼리의 수명으로 갱신 시점을 정한다', async () => {
  const { fetch, start } = setup(async (round) => sealed(round, Date.now() - 3_600_000));
  start();

  await wait(49_999);
  expect(fetch).toHaveBeenCalledTimes(1);
  await wait(1);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('갱신에 실패하면 1초부터 최대 30초까지 간격을 늘려 다시 시도한다', async () => {
  const at: number[] = [];
  const { clients, start } = setup(async (round) => {
    at.push(Date.now());
    if (round > 1) throw new TypeError('Network request failed');
    return sealed(round);
  });
  start();
  await wait(0);
  clients[0].goLive();

  await wait(50_000 + 125_000);

  const gaps = at.slice(1).map((time, i) => (time - at[i]) / 1000);
  expect(gaps).toEqual([50, 1, 2, 4, 8, 16, 30, 30, 30]);
  expect(clients).toHaveLength(1);
  expect(clients[0].closed).toBe(false);
});

test('연결된 채로 갱신에 성공하면 다시 시도하는 간격이 처음으로 돌아간다', async () => {
  const at: number[] = [];
  const { clients, start } = setup(async (round) => {
    at.push(Date.now());
    if ([2, 3, 5, 6].includes(round)) throw new TypeError('Network request failed');
    return sealed(round);
  });
  start();
  await wait(0);
  clients[0].goLive();

  await wait(110_000);

  const gaps = at.slice(1).map((time, i) => (time - at[i]) / 1000);
  expect(gaps).toEqual([50, 1, 2, 50, 1, 2]);
});

test('처음 봉인을 받지 못해도 다시 시도해 연결한다', async () => {
  const { clients, start } = setup(async (round) => {
    if (round === 1) throw new TypeError('Network request failed');
    return sealed(round);
  });
  start();
  await wait(0);
  expect(clients).toHaveLength(0);

  await wait(1_000);

  expect(clients).toHaveLength(1);
});

test('처음부터 401이면 멈추고 onUnauthorized를 한 번 부른다', async () => {
  const { clients, fetch, onUnauthorized, start } = setup(async () => {
    throw new Unauthorized();
  });
  start();
  await wait(120_000);

  expect(onUnauthorized).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(clients).toHaveLength(0);
});

test('갱신할 때 401이면 연결을 끊고 onUnauthorized를 한 번 부른다', async () => {
  const { clients, fetch, onUnauthorized, start } = setup(async (round) => {
    if (round > 1) throw new Unauthorized();
    return sealed(round);
  });
  start();
  await wait(0);
  clients[0].goLive();
  await wait(200_000);

  expect(onUnauthorized).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(clients[0].closed).toBe(true);
  expect(jest.getTimerCount()).toBe(0);
});

test('error 상태가 되면 클라이언트를 새로 만들어 다시 구독한다', async () => {
  const { clients, onChange, start } = setup();
  start();
  await wait(0);
  clients[0].goLive();

  clients[0].subscriptions[1].emitState('error');
  expect(clients[0].closed).toBe(true);
  await wait(1_000);

  expect(clients).toHaveLength(2);
  clients[1].subscriptions[0].emitUpdate();
  expect(onChange).toHaveBeenCalledTimes(1);
});

test('한쪽 구독만 계속 실패해도 다시 연결하는 간격이 늘어난다', async () => {
  const { clients, start } = setup();
  start();
  await wait(0);

  const failOnce = () => {
    const client = clients[clients.length - 1];
    client.subscriptions[0].emitState('live');
    client.subscriptions[1].emitState('error');
  };
  failOnce();
  await wait(1_000);
  expect(clients).toHaveLength(2);
  failOnce();
  await wait(1_999);
  expect(clients).toHaveLength(2);
  await wait(1);
  expect(clients).toHaveLength(3);
});

test('모두 연결되면 다시 시도하는 간격이 처음으로 돌아간다', async () => {
  const { clients, start } = setup();
  start();
  await wait(0);
  clients[0].subscriptions[0].emitState('error');
  await wait(1_000);
  clients[1].goLive();

  clients[1].subscriptions[0].emitState('error');
  await wait(1_000);

  expect(clients).toHaveLength(3);
});

test('renew가 거절되면 새 클라이언트로 다시 구독한다', async () => {
  const { clients, start } = setup();
  start();
  await wait(0);
  clients[0].goLive();
  clients[0].subscriptions[0].renewError = new Error('fingerprint mismatch');

  await wait(50_000);
  expect(clients[0].closed).toBe(true);
  await wait(1_000);

  expect(clients).toHaveLength(2);
});

test('해제하면 타이머와 연결이 남지 않는다', async () => {
  const { clients, fetch, onChange, start } = setup();
  const stop = start();
  await wait(0);
  clients[0].goLive();

  stop();

  expect(clients[0].closed).toBe(true);
  expect(clients[0].subscriptions.map((s) => s.unsubscribed)).toEqual([true, true]);
  expect(jest.getTimerCount()).toBe(0);
  clients[0].subscriptions[0].emitUpdate();
  await wait(120_000);
  expect(onChange).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('봉인을 기다리는 사이에 해제하면 연결하지 않는다', async () => {
  let answer: (queries: SealedLiveQuery<unknown>[]) => void = () => {};
  const { clients, start } = setup(() => new Promise((resolve) => (answer = resolve)));
  const stop = start();
  await wait(0);

  stop();
  answer(sealed(1));
  await wait(60_000);

  expect(clients).toHaveLength(0);
  expect(jest.getTimerCount()).toBe(0);
});
