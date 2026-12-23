import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import type { Kind } from '@/data/types';
import * as rules from './composeRules';
import type { Filter, UiState } from './composeRules';

interface Ui extends UiState {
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
  /** 쓰던 글과 보던 카테고리는 계정의 것이라 계정을 떠날 때 지운다. */
  leaveAccount(): void;
}

type Saved = Pick<UiState, 'mode' | 'draft' | 'filter' | 'view'>;

const empty: UiState = { mode: 'todo', draft: '', filter: 'all', view: null, composeCategory: null };

// 저장본을 읽지 못해도 앱은 열려야 한다. 이때는 기본값으로 시작한다.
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

function restore(saved: unknown): UiState {
  const s = (saved ?? {}) as Partial<Record<keyof Saved, unknown>>;
  const view = typeof s.view === 'string' ? s.view : null;
  return {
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
      leaveAccount: () => set((s) => ({ ...empty, mode: s.mode, focusToken: 0 })),
    }),
    {
      name: 'tick:ui',
      storage,
      partialize: ({ mode, draft, filter, view }) => ({ mode, draft, filter, view }),
      merge: (saved, current) => ({ ...current, ...restore(saved) }),
    },
  ),
);
