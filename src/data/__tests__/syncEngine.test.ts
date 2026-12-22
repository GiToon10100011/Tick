import { createSyncEngine } from '@/data/syncEngine';
import type { Op, SendResult, Snapshot } from '@/data/types';

const op = (opId: string): Op => ({
  opId,
  table: 'todos',
  id: opId,
  type: 'patch',
  patch: { text: opId },
});

const snapshot: Snapshot = { items: [], categories: [] };

/** 밖에서 끝낼 수 있는 약속. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function setup({ ops = [] as Op[], active = true } = {}) {
  const log: string[] = [];
  const state = { ops, base: undefined as Snapshot | undefined };
  const answers = {
    send: async (_op: Op): Promise<SendResult> => ({ status: 'ok' }),
    fetchAll: async (): Promise<Snapshot> => snapshot,
  };
  let setActive: (active: boolean) => void = () => {};
  let goOnline: () => void = () => {};
  let remoteChange: () => void = () => {};
  const watching = { active: false, online: false, remote: false };

  const engine = createSyncEngine({
    remote: {
      send(sent) {
        log.push(`send ${sent.opId}`);
        return answers.send(sent);
      },
      fetchAll() {
        log.push('fetchAll');
        return answers.fetchAll();
      },
      subscribe(onChange) {
        log.push('subscribe');
        remoteChange = onChange;
        watching.remote = true;
        return () => {
          log.push('unsubscribe');
          watching.remote = false;
        };
      },
    },
    getOps: () => state.ops,
    settle(done, rejected) {
      state.ops = state.ops
        .filter((o) => !done.includes(o.opId))
        .map((o) => (rejected[o.opId] ? { ...o, error: rejected[o.opId] } : o));
    },
    setBase(next) {
      state.base = next;
    },
    watchActive(cb) {
      setActive = cb;
      watching.active = true;
      cb(active);
      return () => (watching.active = false);
    },
    watchOnline(cb) {
      goOnline = cb;
      watching.online = true;
      return () => (watching.online = false);
    },
  });

  return {
    answers,
    engine,
    log,
    state,
    watching,
    count: (entry: string) => log.filter((l) => l === entry).length,
    setActive: (next: boolean) => setActive(next),
    goOnline: () => goOnline(),
    remoteChange: () => remoteChange(),
  };
}

const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('sync', () => {
  test('보내기가 끝난 뒤에 가져온다', async () => {
    const { engine, log, state } = setup({ ops: [op('1'), op('2')] });

    await engine.sync();

    expect(log).toEqual(['send 1', 'send 2', 'fetchAll']);
    expect(state.ops).toEqual([]);
    expect(state.base).toBe(snapshot);
  });

  test('보내기가 중간에 멈추면 가져오지 않는다', async () => {
    const { answers, engine, log, state } = setup({ ops: [op('1'), op('2'), op('3')] });
    answers.send = async ({ opId }) => ({ status: opId === '2' ? 'retry' : 'ok' });

    await engine.sync();

    expect(log).toEqual(['send 1', 'send 2']);
    expect(state.ops.map((o) => o.opId)).toEqual(['2', '3']);
    expect(state.base).toBeUndefined();
  });

  test('거절된 작업이 있어도 나머지를 보내고 가져온다', async () => {
    const { answers, engine, log, state } = setup({ ops: [op('1'), op('2')] });
    answers.send = async ({ opId }) =>
      opId === '1' ? { status: 'reject', message: '너무 깁니다.' } : { status: 'ok' };

    await engine.sync();

    expect(log).toEqual(['send 1', 'send 2', 'fetchAll']);
    expect(state.ops).toEqual([{ ...op('1'), error: '너무 깁니다.' }]);
  });

  test('동시에 여러 번 불러도 한 번에 하나만 돈다', async () => {
    const { answers, count, engine } = setup();
    const first = deferred<Snapshot>();
    answers.fetchAll = () => first.promise;

    const runs = [engine.sync()];
    await wait(0);
    runs.push(engine.sync(), engine.sync(), engine.sync());
    await wait(0);
    expect(count('fetchAll')).toBe(1);

    first.resolve(snapshot);
    await Promise.all(runs);

    expect(count('fetchAll')).toBe(2);
  });

  test('가져오는 중에 쌓인 작업은 사라지지 않는다', async () => {
    const { answers, engine, log, state } = setup({ ops: [op('1')] });
    const first = deferred<Snapshot>();
    answers.fetchAll = () => first.promise;

    const running = engine.sync();
    await wait(0);
    state.ops = [...state.ops, op('2')];
    first.resolve(snapshot);
    await running;

    expect(state.ops.map((o) => o.opId)).toEqual(['2']);
    await engine.sync();
    expect(log.filter((l) => l.startsWith('send'))).toEqual(['send 1', 'send 2']);
  });

  test('fetchAll이 실패해도 예외가 밖으로 나가지 않고 기존 base가 유지된다', async () => {
    const { answers, engine, state } = setup();
    await engine.sync();
    answers.fetchAll = async () => {
      throw new Error('500');
    };

    await expect(engine.sync()).resolves.toBeUndefined();
    expect(state.base).toBe(snapshot);
  });

  test('한 번 실패한 뒤에도 다시 동기화할 수 있다', async () => {
    const { answers, count, engine } = setup();
    answers.fetchAll = async () => {
      throw new Error('500');
    };
    await engine.sync();

    await engine.sync();

    expect(count('fetchAll')).toBe(2);
  });
});

describe('start', () => {
  test('시작하면 구독하고 한 번 동기화한다', async () => {
    const { engine, log } = setup();

    engine.start();
    await wait(0);

    expect(log).toEqual(['subscribe', 'fetchAll']);
  });

  test('숨겨진 채 시작하면 구독하지 않고 동기화만 한다', async () => {
    const { engine, log } = setup({ active: false });

    engine.start();
    await wait(0);

    expect(log).toEqual(['fetchAll']);
  });

  test('화면이 숨겨지면 구독을 끊고, 돌아오면 다시 구독한 뒤 동기화한다', async () => {
    const { engine, log, setActive } = setup();
    engine.start();
    await wait(0);
    log.length = 0;

    setActive(false);
    await wait(60_000);
    expect(log).toEqual(['unsubscribe']);
    setActive(true);
    await wait(0);

    expect(log).toEqual(['unsubscribe', 'subscribe', 'fetchAll']);
  });

  test('같은 상태를 다시 알려도 구독이 겹치지 않는다', async () => {
    const { count, engine, setActive } = setup();
    engine.start();
    setActive(true);
    await wait(0);

    expect(count('subscribe')).toBe(1);
  });

  test('네트워크가 돌아오면 동기화한다', async () => {
    const { count, engine, goOnline } = setup();
    engine.start();
    await wait(0);

    goOnline();
    await wait(0);

    expect(count('fetchAll')).toBe(2);
  });

  test('다른 기기에서 연달아 바뀌면 300ms 뒤 한 번만 동기화한다', async () => {
    const { count, engine, remoteChange } = setup();
    engine.start();
    await wait(0);

    remoteChange();
    await wait(200);
    remoteChange();
    await wait(99);
    expect(count('fetchAll')).toBe(1);
    await wait(1);
    expect(count('fetchAll')).toBe(2);
    await wait(1_000);

    expect(count('fetchAll')).toBe(2);
  });

  test('보내지 못한 작업이 있으면 30초마다 다시 보낸다', async () => {
    const { answers, count, engine } = setup({ ops: [op('1')] });
    answers.send = async () => ({ status: 'retry' });
    engine.start();
    await wait(0);

    await wait(29_999);
    expect(count('send 1')).toBe(1);
    await wait(1);
    expect(count('send 1')).toBe(2);
    await wait(30_000);

    expect(count('send 1')).toBe(3);
  });

  test('보낼 작업이 없거나 거절된 작업만 있으면 30초마다 요청하지 않는다', async () => {
    const { engine, log } = setup({ ops: [{ ...op('1'), error: '너무 깁니다.' }] });
    engine.start();
    await wait(0);

    await wait(120_000);

    expect(log).toEqual(['subscribe', 'fetchAll']);
  });
});

describe('stop', () => {
  test('모두 해제하고 타이머를 남기지 않는다', async () => {
    const { engine, goOnline, log, remoteChange, watching } = setup();
    engine.start();
    await wait(0);
    remoteChange();
    log.length = 0;

    engine.stop();

    expect(watching).toEqual({ active: false, online: false, remote: false });
    expect(jest.getTimerCount()).toBe(0);
    goOnline();
    remoteChange();
    await wait(60_000);
    expect(log).toEqual(['unsubscribe']);
  });

  test('보내는 중에 멈추면 보낸 것만 정리하고 더 보내거나 가져오지 않는다', async () => {
    const { answers, engine, log, state } = setup({ ops: [op('1'), op('2')] });
    const first = deferred<SendResult>();
    answers.send = () => first.promise;
    const running = engine.sync();
    await wait(0);

    engine.stop();
    first.resolve({ status: 'ok' });
    await running;

    expect(log).toEqual(['send 1']);
    expect(state.ops.map((o) => o.opId)).toEqual(['2']);
  });

  test('가져오는 중에 멈추면 결과를 버린다', async () => {
    const { answers, engine, state } = setup();
    const first = deferred<Snapshot>();
    answers.fetchAll = () => first.promise;
    const running = engine.sync();
    await wait(0);

    engine.stop();
    first.resolve(snapshot);
    await running;

    expect(state.base).toBeUndefined();
  });
});
