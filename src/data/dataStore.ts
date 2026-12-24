import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';

import { applyOps } from './outbox';
import type { SyncDeps, SyncEngine } from './syncEngine';
import type { Category, Item, Kind, Op, Snapshot } from './types';

type Saved = { base: Snapshot; ops: Op[] };

type Data = Saved & {
  userId: string | null; // 지금 열려 있는 계정. 읽는 중이거나 닫혀 있으면 null
  view: Snapshot; // applyOps(base, ops)
  open(userId: string): Promise<void>;
  close(): void;
  forget(userId: string): Promise<void>; // 떠난 계정의 저장본을 지운다. 못 보낸 변경이 있으면 그 변경만 남긴다.
  addItem(input: { text: string; kind: Kind; category_id: string | null }): Item | null;
  updateItem(id: string, patch: Partial<Pick<Item, 'text' | 'kind' | 'category_id'>>): void;
  archiveItem(id: string): void;
  restoreItem(id: string): void;
  deleteItem(id: string): void;
  /** 방금 지운 항목을 같은 ID와 내용으로 되살린다. */
  undeleteItem(item: Item): void;
  addCategory(name: string): Category;
  updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'position'>>): void;
  deleteCategory(id: string): void;
  retryRejected(): void;
  syncNow(): Promise<void>;
};

export type StoreSide = Pick<SyncDeps, 'getOps' | 'settle' | 'setBase'>;
type Connect = (userId: string, store: StoreSide) => SyncEngine;

let connect: Connect | undefined;

// 서버와 이어 주는 코드는 앱이 시작할 때 등록한다. 스토어는 네트워크와 플랫폼을 모른다.
export function connectSync(factory: Connect) {
  connect = factory;
}

const EMPTY: Snapshot = { items: [], categories: [] };
const CLOSED = { userId: null, base: EMPTY, ops: [], view: EMPTY };
const keyOf = (userId: string) => `tick:data:${userId}`;
const now = () => new Date().toISOString();

let engine: SyncEngine | undefined;
let generation = 0; // 열거나 닫을 때마다 바뀐다. 늦게 끝난 읽기와 동기화 결과를 버리는 데 쓴다.
let writes: Promise<void> = Promise.resolve();

function parse(raw: string): Saved | null {
  try {
    const saved = JSON.parse(raw);
    const ok =
      Array.isArray(saved?.base?.items) &&
      Array.isArray(saved.base.categories) &&
      Array.isArray(saved.ops);
    return ok ? { base: saved.base, ops: saved.ops } : null;
  } catch {
    return null;
  }
}

async function load(userId: string): Promise<Saved> {
  const key = keyOf(userId);
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return { base: EMPTY, ops: [] };
  const saved = parse(raw);
  if (saved) return saved;
  // 곧 덮어쓰게 되므로 읽지 못한 원문을 먼저 따로 남긴다.
  await AsyncStorage.setItem(`${key}:broken`, raw);
  return { base: EMPTY, ops: [] };
}

export const useData = create<Data>()((set, get) => {
  function commit(base: Snapshot, ops: Op[]) {
    const { userId } = get();
    if (!userId) return;
    set({ base, ops, view: applyOps(base, ops) });
    const json = JSON.stringify({ base, ops } satisfies Saved);
    writes = writes
      .then(() => AsyncStorage.setItem(keyOf(userId), json))
      .catch(() => console.warn('이 기기에 저장하지 못했습니다. 다음 변경 때 다시 저장합니다.'));
  }

  function push(op: Op) {
    if (!get().userId) return;
    commit(get().base, [...get().ops, op]);
    void engine?.sync();
  }

  function patchItem(id: string, patch: Partial<Item>) {
    if (Object.keys(patch).length === 0) return;
    if (!get().view.items.some((item) => item.id === id)) return;
    push({ opId: randomUUID(), table: 'todos', id, type: 'patch', patch });
  }

  function storeSide(mine: number): StoreSide {
    const current = () => mine === generation;
    return {
      getOps: () => (current() ? get().ops : []),
      settle(done, rejected) {
        if (!current()) return;
        const { base, ops } = get();
        const finished = new Set(done);
        // 끝난 작업을 base에 먼저 반영해야 새 스냅샷을 받기 전까지 화면에서 사라지지 않는다.
        commit(
          applyOps(base, ops.filter((op) => finished.has(op.opId))),
          ops
            .filter((op) => !finished.has(op.opId))
            .map((op) => (rejected[op.opId] ? { ...op, error: rejected[op.opId] } : op)),
        );
      },
      setBase(base) {
        if (current()) commit(base, get().ops);
      },
    };
  }

  return {
    ...CLOSED,

    async open(userId) {
      if (get().userId === userId) {
        // 다시 로그인한 경우다. 목록은 그대로 두고 끊긴 동기화만 새로 시작한다.
        engine?.stop();
        engine?.start();
        return;
      }
      get().close();
      const mine = ++generation;
      await writes;
      const saved = await load(userId);
      if (mine !== generation) return;
      set({ userId, ...saved, view: applyOps(saved.base, saved.ops) });
      engine = connect?.(userId, storeSide(mine));
      engine?.start();
    },

    close() {
      generation++;
      engine?.stop();
      engine = undefined;
      set(CLOSED);
    },

    async forget(userId) {
      if (get().userId === userId) get().close();
      const key = keyOf(userId);
      // 저장과 같은 줄에 세운다. 먼저 지우면 아직 끝나지 않은 저장이 목록을 되살린다.
      writes = writes
        .then(async () => {
          const raw = await AsyncStorage.getItem(key);
          const ops = (raw === null ? null : parse(raw))?.ops ?? [];
          // 서버에서 받은 목록은 다시 로그인하면 새로 받으므로 못 보낸 변경만 있으면 된다.
          if (ops.length > 0) await AsyncStorage.setItem(key, JSON.stringify({ base: EMPTY, ops }));
          else await AsyncStorage.removeItem(key);
          await AsyncStorage.removeItem(`${key}:broken`);
        })
        .catch(() => console.warn('떠난 계정의 목록을 이 기기에서 지우지 못했습니다.'));
      await writes;
    },

    addItem({ text, kind, category_id }) {
      const { userId } = get();
      const trimmed = text.trim();
      if (!userId || !trimmed) return null;
      const row: Item = {
        id: randomUUID(),
        user_id: userId,
        text: trimmed,
        kind,
        category_id,
        is_archived: false,
        created_at: now(),
        done_at: null,
      };
      push({ opId: randomUUID(), table: 'todos', id: row.id, type: 'insert', row });
      return row;
    },

    updateItem(id, patch) {
      if (patch.text === undefined) return patchItem(id, patch);
      const text = patch.text.trim();
      if (text) patchItem(id, { ...patch, text });
    },

    archiveItem: (id) => patchItem(id, { is_archived: true, done_at: now() }),
    restoreItem: (id) => patchItem(id, { is_archived: false, done_at: null }),

    deleteItem(id) {
      push({ opId: randomUUID(), table: 'todos', id, type: 'delete' });
    },

    undeleteItem(item) {
      const { userId, view } = get();
      if (item.user_id !== userId) return;
      const kept = view.categories.some((c) => c.id === item.category_id);
      const row = kept ? item : { ...item, category_id: null };
      push({ opId: randomUUID(), table: 'todos', id: row.id, type: 'insert', row });
    },

    addCategory(name) {
      const { userId, view } = get();
      if (!userId) throw new Error('아직 목록을 열지 않았습니다.');
      const row: Category = {
        id: randomUUID(),
        user_id: userId,
        name: name.trim(),
        position: Math.max(-1, ...view.categories.map((category) => category.position)) + 1,
        created_at: now(),
      };
      push({ opId: randomUUID(), table: 'categories', id: row.id, type: 'insert', row });
      return row;
    },

    updateCategory(id, patch) {
      const next = patch.name === undefined ? patch : { ...patch, name: patch.name.trim() };
      if (Object.keys(next).length === 0 || next.name === '') return;
      push({ opId: randomUUID(), table: 'categories', id, type: 'patch', patch: next });
    },

    deleteCategory(id) {
      push({ opId: randomUUID(), table: 'categories', id, type: 'delete' });
    },

    retryRejected() {
      commit(get().base, get().ops.map(({ error, ...op }) => op as Op));
      void engine?.sync();
    },

    async syncNow() {
      await engine?.sync();
    },
  };
});
