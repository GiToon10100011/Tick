import type { Category, Item, Op, SendResult, Snapshot } from './types';

export interface FlushResult {
  /** 서버에 저장된 작업의 opId. 이것만 대기열에서 지운다. */
  done: string[];
  /** 서버가 거절한 작업의 opId와 이유. */
  rejected: Record<string, string>;
  /** 연결 문제로 중간에 멈췄는지. */
  stopped: boolean;
}

const target = (op: Op) => `${op.table}:${op.id}`;

/** 지금 보낼 수 있는 작업. 거절된 작업과 그 항목의 뒤 작업은 뺀다. */
export function sendable(ops: Op[]): Op[] {
  const blocked = new Set<string>();
  return ops.filter((op) => {
    if (op.error !== undefined) blocked.add(target(op));
    return !blocked.has(target(op));
  });
}

/** 쌓인 순서대로 보낸다. 연결 문제면 멈추고, 거절되면 그 항목만 건너뛴다. */
export async function flush(
  ops: Op[],
  send: (op: Op) => Promise<SendResult>,
): Promise<FlushResult> {
  const done: string[] = [];
  const rejected: Record<string, string> = {};
  const blocked = new Set<string>();

  for (const op of sendable(ops)) {
    if (blocked.has(target(op))) continue;
    const result = await send(op);
    if (result.status === 'retry') return { done, rejected, stopped: true };
    if (result.status === 'reject') {
      rejected[op.opId] = result.message;
      blocked.add(target(op));
    } else {
      done.push(op.opId);
    }
  }
  return { done, rejected, stopped: false };
}

function applyTo<T extends { id: string }>(rows: T[], op: Op): T[] {
  switch (op.type) {
    case 'insert':
      return rows.some((row) => row.id === op.id) ? rows : [...rows, op.row as unknown as T];
    case 'patch':
      return rows.map((row) => (row.id === op.id ? { ...row, ...(op.patch as Partial<T>) } : row));
    case 'delete':
      return rows.filter((row) => row.id !== op.id);
  }
}

/** 서버 내용에 아직 보내지 못한 변경을 겹쳐 화면에 보일 내용을 만든다. 원본은 바꾸지 않는다. */
export function applyOps(base: Snapshot, ops: Op[]): Snapshot {
  let items: Item[] = base.items;
  let categories: Category[] = base.categories;

  for (const op of ops) {
    if (op.table === 'todos') {
      items = applyTo(items, op);
      continue;
    }
    categories = applyTo(categories, op);
    if (op.type === 'delete') {
      items = items.map((item) =>
        item.category_id === op.id ? { ...item, category_id: null } : item,
      );
    }
  }
  return { items, categories };
}
