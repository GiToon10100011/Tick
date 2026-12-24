import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import type { SortOrder } from '@/data/selectors';
import type { Kind } from '@/data/types';
import * as rules from './composeRules';
import type { Filter, UiState } from './composeRules';

export type ThemeSetting = 'system' | 'light' | 'dark';

/** 계정이 아니라 이 기기의 설정이다. 계정을 떠나도 남는다. */
interface Settings {
  sortActive: SortOrder;
  sortArchive: SortOrder;
  theme: ThemeSetting;
}

/** 편집 화면에서 사용자가 고친 값만 담는다. 손대지 않은 값은 다른 기기의 변경을 그대로 따라간다. */
export type EditDraft = { text?: string; kind?: Kind; category_id?: string | null };

interface Ui extends UiState, Settings {
  /** 쓰던 글의 주인. 저장본에 함께 적어 다른 계정에서는 쓰지 않는다. */
  owner: string | null;
  /** 값이 바뀔 때마다 입력칸이 포커스를 가져간다. */
  focusToken: number;
  focusComposer(): void;
  /** 홈의 카테고리 시트. 단축키로 다른 화면에서도 열 수 있어 홈 밖에 둔다. */
  categoriesOpen: boolean;
  showCategories(open: boolean): void;
  setDraft(draft: string): void;
  /** 저장하지 않은 편집 내용. 앱이 꺼져도 남도록 항목 ID마다 기기에 둔다. */
  edits: Record<string, EditDraft>;
  /** 고친 값을 더한다. undefined로 주면 그 값은 고치지 않은 것이 된다. */
  setEdit(id: string, patch: EditDraft): void;
  clearEdit(id: string): void;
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
  setSortActive(order: SortOrder): void;
  setSortArchive(order: SortOrder): void;
  setTheme(theme: ThemeSetting): void;
}

type Saved = Pick<Ui, 'owner' | 'mode' | 'draft' | 'edits' | 'filter' | 'view' | keyof Settings>;

const empty: UiState = { mode: 'todo', draft: '', filter: 'all', view: null, composeCategory: null };
const defaults: Settings = { sortActive: 'dateAsc', sortArchive: 'dateDesc', theme: 'system' };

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
const isSort = (v: unknown): v is SortOrder => v === 'dateAsc' || v === 'dateDesc' || v === 'nameAsc';
const isTheme = (v: unknown): v is ThemeSetting => v === 'system' || v === 'light' || v === 'dark';

/** 비운 본문은 되살리지 않는다. 다시 열었을 때 글이 사라진 것처럼 보인다. */
function restoreEdits(saved: unknown): Ui['edits'] {
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {};
  const edits: Ui['edits'] = {};
  for (const [id, value] of Object.entries(saved)) {
    const { text, kind, category_id } = (value ?? {}) as Record<keyof EditDraft, unknown>;
    const edit: EditDraft = {};
    if (typeof text === 'string' && text.trim()) edit.text = text;
    if (isKind(kind)) edit.kind = kind;
    if (typeof category_id === 'string' || category_id === null) edit.category_id = category_id;
    if (Object.keys(edit).length > 0) edits[id] = edit;
  }
  return edits;
}

function restore(saved: unknown): UiState & Settings & Pick<Ui, 'owner' | 'edits'> {
  const s = (saved ?? {}) as Partial<Record<keyof Saved, unknown>>;
  const view = typeof s.view === 'string' ? s.view : null;
  return {
    owner: typeof s.owner === 'string' ? s.owner : null,
    mode: isKind(s.mode) ? s.mode : empty.mode,
    draft: typeof s.draft === 'string' ? s.draft : empty.draft,
    edits: restoreEdits(s.edits),
    filter: isKind(s.filter) ? s.filter : empty.filter,
    view,
    composeCategory: view,
    sortActive: isSort(s.sortActive) ? s.sortActive : defaults.sortActive,
    sortArchive: isSort(s.sortArchive) ? s.sortArchive : defaults.sortArchive,
    theme: isTheme(s.theme) ? s.theme : defaults.theme,
  };
}

export const useUi = create<Ui>()(
  persist(
    (set) => ({
      ...empty,
      ...defaults,
      owner: null,
      focusToken: 0,
      focusComposer: () => set((s) => ({ focusToken: s.focusToken + 1 })),
      categoriesOpen: false,
      showCategories: (categoriesOpen) => set({ categoriesOpen }),
      setDraft: (draft) => set({ draft }),
      edits: {},
      setEdit: (id, patch) =>
        set((s) => {
          const { [id]: before, ...others } = s.edits;
          const edit = Object.fromEntries(
            Object.entries({ ...before, ...patch }).filter(([, value]) => value !== undefined),
          );
          return { edits: Object.keys(edit).length > 0 ? { ...others, [id]: edit } : others };
        }),
      clearEdit: (id) =>
        set((s) => {
          const { [id]: _, ...others } = s.edits;
          return { edits: others };
        }),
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
      setSortActive: (sortActive) => set({ sortActive }),
      setSortArchive: (sortArchive) => set({ sortArchive }),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'tick:ui',
      storage,
      partialize: ({ owner, mode, draft, edits, filter, view, sortActive, sortArchive, theme }) => ({
        owner,
        mode,
        draft,
        edits,
        filter,
        view,
        sortActive,
        sortArchive,
        theme,
      }),
      merge: (saved, current) => ({ ...current, ...restore(saved) }),
    },
  ),
);

function cleared(s: Ui, owner: string | null): Partial<Ui> {
  return { ...empty, owner, mode: s.mode, edits: {}, focusToken: 0, categoriesOpen: false };
}

/** 저장본을 다 읽은 뒤에 실행한다. 먼저 바꾸면 저장본을 덮어쓰거나 저장본에 덮인다. */
function afterRead(run: () => void): void {
  if (useUi.persist.hasHydrated()) return run();
  const stop = useUi.persist.onFinishHydration(() => {
    stop();
    run();
  });
}
