import type { SealedLiveQuery } from '@neon/realtime/client';

import { Unauthorized } from './remote';

const RENEW_BEFORE_MS = 10_000;
const FIRST_RETRY_MS = 1_000;
const MAX_RETRY_MS = 30_000;

/** `@neon/realtime` 구독에서 쓰는 부분. 행은 보관하지 않고 "바뀌었다"는 신호로만 쓴다. */
export interface LiveSubscription {
  onUpdate(listener: () => void): () => void;
  onStateChange(listener: (state: { status: string }) => void): () => void;
  /** 서버가 받아들여야 끝난다. 연결이 끊긴 동안에는 끝나지 않을 수 있다. */
  renew(query: SealedLiveQuery<unknown>): Promise<void>;
  unsubscribe(): void;
}

export interface LiveClient {
  subscribe(query: SealedLiveQuery<unknown>, options: { materialize: false }): LiveSubscription;
  close(): void;
}

export interface LiveDeps {
  /** 로그인이 풀렸으면 `Unauthorized`를 던진다. */
  fetchSealed(): Promise<SealedLiveQuery<unknown>[]>;
  createClient(): LiveClient;
  onUnauthorized(): void;
}

/** 봉인 쿼리를 새로 받아야 할 때까지 남은 시간. 기기 시계가 틀려도 맞도록 수명으로 계산한다. */
function renewDelay(queries: SealedLiveQuery<unknown>[], requestedAt: number): number {
  const lifetime = Math.min(...queries.map((q) => q.expiresAt - (q.issuedAt ?? requestedAt)));
  return Math.max(FIRST_RETRY_MS, lifetime - RENEW_BEFORE_MS - (Date.now() - requestedAt));
}

/** 다른 기기에서 바뀐 것을 알려 주는 구독. 끊기거나 만료되면 스스로 다시 연결한다. */
export function createLive(deps: LiveDeps): (onChange: () => void) => () => void {
  return (onChange) => {
    let client: LiveClient | undefined;
    let subscriptions: LiveSubscription[] = [];
    let connected = new Set<LiveSubscription>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    /** 끊을 때마다 늘어난다. 이전 연결에서 늦게 온 응답과 신호를 버리는 데 쓴다. */
    let generation = 0;

    const schedule = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(refresh, ms);
    };

    const retry = () => {
      schedule(Math.min(FIRST_RETRY_MS * 2 ** failures, MAX_RETRY_MS));
      failures += 1;
    };

    /** 구독이 모두 살아 있을 때만 성공으로 본다. 하나만 계속 실패해도 간격은 늘어나야 한다. */
    const resetIfConnected = () => {
      if (subscriptions.length > 0 && connected.size === subscriptions.length) failures = 0;
    };

    const disconnect = () => {
      generation += 1;
      clearTimeout(timer);
      const old = { client, subscriptions };
      client = undefined;
      subscriptions = [];
      connected = new Set();
      old.subscriptions.forEach((subscription) => subscription.unsubscribe());
      old.client?.close();
    };

    const reconnect = () => {
      disconnect();
      retry();
    };

    const connect = (queries: SealedLiveQuery<unknown>[]) => {
      const mine = generation;
      const next = deps.createClient();
      client = next;
      subscriptions = queries.map((query) => next.subscribe(query, { materialize: false }));
      for (const subscription of subscriptions) {
        subscription.onUpdate(() => {
          if (mine === generation) onChange();
        });
        subscription.onStateChange(({ status }) => {
          if (mine !== generation) return;
          if (status === 'error') return reconnect();
          if (status === 'live') connected.add(subscription);
          else connected.delete(subscription);
          resetIfConnected();
        });
      }
    };

    const renew = async (queries: SealedLiveQuery<unknown>[]) => {
      const mine = generation;
      try {
        await Promise.all(subscriptions.map((s, i) => s.renew(queries[i])));
        if (mine === generation) resetIfConnected();
      } catch {
        if (mine === generation) reconnect();
      }
    };

    async function refresh() {
      const mine = generation;
      const requestedAt = Date.now();
      let queries: SealedLiveQuery<unknown>[];
      try {
        queries = await deps.fetchSealed();
      } catch (error) {
        if (mine !== generation) return;
        if (error instanceof Unauthorized) {
          disconnect();
          deps.onUnauthorized();
        } else {
          retry();
        }
        return;
      }
      if (mine !== generation) return;

      schedule(renewDelay(queries, requestedAt));
      if (client) {
        void renew(queries);
        return;
      }
      try {
        connect(queries);
      } catch {
        reconnect();
      }
    }

    void refresh();
    return disconnect;
  };
}
