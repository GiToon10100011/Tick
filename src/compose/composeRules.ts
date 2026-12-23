import type { Kind } from '@/data/types';

export type Filter = 'all' | Kind;

export interface UiState {
  mode: Kind;
  draft: string;
  filter: Filter;
  /** 보고 있는 카테고리. null은 전체. */
  view: string | null;
  /** 다음에 추가할 항목의 카테고리. null은 미분류. */
  composeCategory: string | null;
}

export const setMode = (s: UiState, mode: Kind): UiState => ({ ...s, mode });

export const toggleMode = (s: UiState): UiState => setMode(s, s.mode === 'todo' ? 'memo' : 'todo');

export const setFilter = (s: UiState, filter: Filter): UiState => ({
  ...s,
  filter,
  mode: filter === 'all' ? s.mode : filter,
});

export const setView = (s: UiState, view: string | null): UiState => ({ ...s, view, composeCategory: view });

/** 방금 쓴 항목이 화면에서 가려지지 않게 필터와 카테고리를 푼다. */
export function afterAdd(s: UiState, added: { kind: Kind; category_id: string | null }): UiState {
  const view = s.view === added.category_id ? s.view : null;
  const filter = s.filter === added.kind ? s.filter : 'all';
  return { ...setView(s, view), filter, draft: '' };
}

export function dropMissingCategory(s: UiState, existingIds: string[]): UiState {
  const gone = (id: string | null) => id !== null && !existingIds.includes(id);
  if (gone(s.view)) return setView(s, null);
  return gone(s.composeCategory) ? { ...s, composeCategory: s.view } : s;
}

export interface KeyInput {
  key: string;
  code: string;
  mod: boolean;
  shift: boolean;
  composing: boolean;
}

export function keyAction(e: KeyInput, mode: Kind): 'submit' | 'toggle' | null {
  // 자판 배열이나 한글 조합과 상관없이 같은 자리의 키로 판단한다.
  if (e.mod && e.code === 'Slash') return 'toggle';
  if (e.key !== 'Enter' || e.composing) return null;
  if (e.mod) return 'submit';
  return mode === 'todo' && !e.shift ? 'submit' : null;
}
