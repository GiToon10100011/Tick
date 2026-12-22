import type { SealedLiveQuery } from '@neon/realtime/client';

import type { Op, SendResult, Snapshot } from './types';

const TIMEOUT_MS = 15_000;

export interface Remote {
  send(op: Op): Promise<SendResult>;
  fetchAll(): Promise<Snapshot>;
  subscribe(onChange: () => void): () => void;
}

export interface RequestDeps {
  /** `/api`를 뺀 서버 주소. */
  baseUrl: string;
  /** 이 기기에 저장된 데이터의 주인. 서버의 로그인 계정과 다르면 401이 온다. */
  userId: string;
  authHeaders(): Promise<Record<string, string>>;
  credentials: 'omit' | 'include';
  fetch: typeof fetch;
}

export class Unauthorized extends Error {
  constructor() {
    super('로그인이 필요합니다.');
    this.name = 'Unauthorized';
  }
}

interface Reply {
  status: number;
  /** JSON이 아니면 undefined. */
  body: unknown;
}

/** 요청 하나를 보내고 본문까지 읽는다. 15초를 넘기면 중단한다. */
async function request(
  deps: RequestDeps,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<Reply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await deps.fetch(`${deps.baseUrl}/api/${path}`, {
      method,
      credentials: deps.credentials,
      headers: {
        ...(await deps.authHeaders()),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        'X-Tick-User': deps.userId,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    return { status: response.status, body: parse(text) };
  } finally {
    clearTimeout(timer);
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function field(body: unknown, name: string): unknown {
  return typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>)[name]
    : undefined;
}

/** 읽기 요청. 성공이 아니면 예외를 던진다. */
async function read(deps: RequestDeps, method: 'GET' | 'POST', path: string): Promise<unknown> {
  const { status, body } = await request(deps, method, path);
  if (status === 401) throw new Unauthorized();
  if (status !== 200) throw new Error(`${path}: ${status}`);
  return body;
}

const isTemporary = (status: number) =>
  status === 401 || status === 408 || status === 429 || status >= 500;

/** Realtime 구독에 쓸 봉인 쿼리를 받는다. 접근 권한이 담겨 있어 저장하거나 기록하지 않는다. */
export function createFetchSealed(deps: RequestDeps): () => Promise<SealedLiveQuery<unknown>[]> {
  return async () => {
    const queries = field(await read(deps, 'POST', 'live'), 'queries');
    if (!Array.isArray(queries) || queries.length === 0) {
      throw new Error('live: 응답이 약속한 모양이 아닙니다.');
    }
    return queries;
  };
}

export function createRemote(
  deps: RequestDeps & { onUnauthorized(): void; subscribe: Remote['subscribe'] },
): Remote {
  return {
    async send(op) {
      const { error: _error, ...payload } = op;
      let reply: Reply;
      try {
        reply = await request(deps, 'POST', 'ops', payload);
      } catch {
        return { status: 'retry' };
      }

      if (reply.status === 401) deps.onUnauthorized();
      if (reply.status === 200 && field(reply.body, 'ok') === true) return { status: 'ok' };
      // 우리 서버가 이유를 적어 거절한 것만 거절로 본다.
      // 공용 와이파이의 로그인 화면이나 프록시가 돌려준 답으로 글을 "저장 실패"로 만들지 않는다.
      const message = field(reply.body, 'message');
      if (reply.status >= 400 && !isTemporary(reply.status) && typeof message === 'string') {
        return { status: 'reject', message };
      }
      return { status: 'retry' };
    },

    async fetchAll() {
      try {
        const body = await read(deps, 'GET', 'snapshot');
        const items = field(body, 'items');
        const categories = field(body, 'categories');
        if (!Array.isArray(items) || !Array.isArray(categories)) {
          throw new Error('snapshot: 응답이 약속한 모양이 아닙니다.');
        }
        return { items, categories };
      } catch (error) {
        if (error instanceof Unauthorized) deps.onUnauthorized();
        throw error;
      }
    },

    subscribe: deps.subscribe,
  };
}
