import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import type { Kind } from '@/data/types';
import * as rules from './composeRules';
import type { Filter, UiState } from './composeRules';

interface Ui extends UiState {
  /** 쓰던 글의 주인. 저장본에 함께 적어 다른 계정에서는 쓰지 않는다. */
  owner: string | null;
  /** 값이 바뀔 때마다 입력칸이 포커스를 가져간다. */
  focusToken: number;
  focusComposer(): void;
  setDraft(draft: string): void;
  toggleMode(): void;
  setMode(mode: Kind): void;
  setFilter(filter: Filter): void;
  setView(categoryId: string | null): void;
  setComposeCategory(categoryId: string | null): void;
  afterAdd(added: { kind: Kind; category_id: string | null }): void;
  dropMissingCategory(existingIds: string[]): void;
  /** 이 계정이 쓰던 글이 아니면 지우고 이 계정의 것으로 삼는다. */
  enterAccount(userId: string): void;
  /** 쓰던 글과 보던 카테고리는 계정의 것이라 계정을 떠날 때 지운다. */
  leaveAccount(): void;
}

type Saved = Pick<Ui, 'owner' | 'mode' | 'draft' | 'filter' | 'view'>;

const empty: UiState = { mode: 'todo', draft: '', filter: 'all', view: null, composeCategory: null };

// 저장본을 읽지 못해도 앱은 열려야 한다. 이때는 기본값으로 시작한다.
// 쓰기에 실패해 앞 계정의 글이 남더라도 owner가 달라 다음 계정에는 보이지 않는다.
const storage: PersistStorage<Saved> = {
  async getItem(name) {
    try {
      return JSON.parse((await AsyncStorage.getItem(name)) ?? 'null');
    } catch {
      return null;
    }
  },
  setItem: (name, value) => AsyncStorage.setItem(name, JSON.stringify(value)).catch(() => {}),
  removeItem: (name) => AsyncStorage.removeItem(name).catch(() => {}),
};

const isKind = (v: unknown): v is Kind => v === 'todo' || v === 'memo';

function restore(saved: unknown): UiState & Pick<Ui, 'owner'> {
  const s = (saved ?? {}) as Partial<Record<keyof Saved, unknown>>;
  const view = typeof s.view === 'string' ? s.view : null;
  return {
    owner: typeof s.owner === 'string' ? s.owner : null,
    mode: isKind(s.mode) ? s.mode : empty.mode,
    draft: typeof s.draft === 'string' ? s.draft : empty.draft,
    filter: isKind(s.filter) ? s.filter : empty.filter,
    view,
    composeCategory: view,
  };
}

export const useUi = create<Ui>()(
  persist(
    (set) => ({
      ...empty,
      owner: null,
      focusToken: 0,
      focusComposer: () => set((s) => ({ focusToken: s.focusToken + 1 })),
      setDraft: (draft) => set({ draft }),
      toggleMode: () => set(rules.toggleMode),
      setMode: (mode) => set((s) => rules.setMode(s, mode)),
      setFilter: (filter) => set((s) => rules.setFilter(s, filter)),
      setView: (categoryId) => set((s) => rules.setView(s, categoryId)),
      setComposeCategory: (composeCategory) => set({ composeCategory }),
      afterAdd: (added) => set((s) => rules.afterAdd(s, added)),
      dropMissingCategory: (existingIds) => set((s) => rules.dropMissingCategory(s, existingIds)),
      enterAccount: (userId) =>
        afterRead(() => set((s) => (s.owner === userId ? s : cleared(s, userId)))),
      leaveAccount: () => afterRead(() => set((s) => cleared(s, null))),
    }),
    {
      name: 'tick:ui',
      storage,
      partialize: ({ owner, mode, draft, filter, view }) => ({ owner, mode, draft, filter, view }),
      merge: (saved, current) => ({ ...current, ...restore(saved) }),
    },
  ),
);

function cleared(s: Ui, owner: string | null): Partial<Ui> {
  return { ...empty, owner, mode: s.mode, focusToken: 0 };
}

/** 저장본을 다 읽은 뒤에 실행한다. 먼저 바꾸면 저장본을 덮어쓰거나 저장본에 덮인다. */
function afterRead(run: () => void): void {
  if (useUi.persist.hasHydrated()) return run();
  const stop = useUi.persist.onFinishHydration(() => {
    stop();
    run();
  });
}
