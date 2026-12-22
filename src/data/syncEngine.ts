import { flush, sendable } from './outbox';
import type { Remote } from './remote';
import type { Op, Snapshot } from './types';

const REMOTE_CHANGE_DELAY_MS = 300;
const RETRY_INTERVAL_MS = 30_000;

export interface SyncDeps {
  remote: Remote;
  getOps(): Op[];
  /** 서버가 받은 작업(`done`)과 거절한 작업(`rejected`: opId → 이유)만 정리한다. */
  settle(done: string[], rejected: Record<string, string>): void;
  setBase(snapshot: Snapshot): void;
  /** 등록하면 바로 지금 상태로 한 번 부르고, 그 뒤 바뀔 때마다 부른다. */
  watchActive(cb: (active: boolean) => void): () => void;
  watchOnline(cb: () => void): () => void;
}

export interface SyncEngine {
  /** 쌓인 작업을 보낸 뒤 서버 데이터를 가져온다. 실패해도 예외를 던지지 않는다. */
  sync(): Promise<void>;
  start(): void;
  stop(): void;
}

export function createSyncEngine(deps: SyncDeps): SyncEngine {
  const { remote, getOps, settle, setBase, watchActive, watchOnline } = deps;

  let running: Promise<void> | undefined;
  let again = false;
  /** 멈출 때마다 늘어난다. 멈추기 전에 시작한 요청의 결과를 버리는 데 쓴다. */
  let generation = 0;

  let started = false;
  let active = false;
  let unwatch: (() => void)[] = [];
  let unsubscribe: (() => void) | undefined;
  let changeTimer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setInterval> | undefined;

  const syncOnce = async () => {
    const mine = generation;
    const stopped = () => mine !== generation;

    const result = await flush(getOps(), async (op) =>
      stopped() ? { status: 'retry' } : remote.send(op),
    );
    settle(result.done, result.rejected);
    // 아직 보내지 못한 작업이 있을 때 가져오면 옛 내용이 화면을 덮는다.
    if (result.stopped || stopped()) return;

    const snapshot = await remote.fetchAll();
    if (!stopped()) setBase(snapshot);
  };

  const sync = () => {
    if (running) {
      again = true;
      return running;
    }
    const run = async () => {
      do {
        again = false;
        try {
          await syncOnce();
        } catch {
          // 가져오지 못하면 저장된 목록을 그대로 쓰고, 다음 신호 때 다시 시도한다.
        }
      } while (again);
      running = undefined;
    };
    running = run();
    return running;
  };

  const onRemoteChange = () => {
    if (!active || changeTimer !== undefined) return;
    changeTimer = setTimeout(() => {
      changeTimer = undefined;
      void sync();
    }, REMOTE_CHANGE_DELAY_MS);
  };

  const connect = () => {
    active = true;
    unsubscribe = remote.subscribe(onRemoteChange);
    retryTimer = setInterval(() => {
      if (sendable(getOps()).length > 0) void sync();
    }, RETRY_INTERVAL_MS);
  };

  const disconnect = () => {
    active = false;
    unsubscribe?.();
    unsubscribe = undefined;
    clearTimeout(changeTimer);
    changeTimer = undefined;
    clearInterval(retryTimer);
  };

  return {
    sync,

    start() {
      if (started) return;
      started = true;
      let starting = true;
      unwatch = [
        watchActive((next) => {
          if (!started || next === active) return;
          if (!next) return disconnect();
          connect();
          if (!starting) void sync();
        }),
        watchOnline(() => {
          if (started) void sync();
        }),
      ];
      starting = false;
      void sync();
    },

    stop() {
      started = false;
      generation += 1;
      again = false;
      unwatch.forEach((off) => off());
      unwatch = [];
      disconnect();
    },
  };
}
