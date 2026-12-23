import {
  afterAdd,
  dropMissingCategory,
  keyAction,
  setFilter,
  setMode,
  setView,
  toggleMode,
  type UiState,
} from '../composeRules';

const state = (over: Partial<UiState> = {}): UiState => ({
  mode: 'todo',
  draft: '',
  filter: 'all',
  view: null,
  composeCategory: null,
  ...over,
});

const key = (over: Partial<Parameters<typeof keyAction>[0]> = {}) => ({
  key: 'Enter',
  code: 'Enter',
  mod: false,
  shift: false,
  composing: false,
  ...over,
});

describe('모드와 필터', () => {
  it('모드를 바꿔도 draft가 그대로다', () => {
    const memo = toggleMode(state({ draft: '여권 사진' }));
    expect(memo).toMatchObject({ mode: 'memo', draft: '여권 사진' });
    expect(toggleMode(memo)).toMatchObject({ mode: 'todo', draft: '여권 사진' });
    expect(setMode(memo, 'todo')).toMatchObject({ mode: 'todo', draft: '여권 사진' });
  });

  it('메모로 필터하면 모드도 메모', () => {
    expect(setFilter(state(), 'memo')).toMatchObject({ filter: 'memo', mode: 'memo' });
  });

  it('할 일로 필터하면 모드도 할 일', () => {
    expect(setFilter(state({ mode: 'memo' }), 'todo')).toMatchObject({ filter: 'todo', mode: 'todo' });
  });

  it('모두는 모드를 바꾸지 않는다', () => {
    expect(setFilter(state({ mode: 'memo', filter: 'memo' }), 'all')).toMatchObject({
      filter: 'all',
      mode: 'memo',
    });
  });
});

describe('추가한 뒤', () => {
  it('가려질 종류를 추가하면 필터가 모두로 돌아간다', () => {
    const memoOnly = state({ filter: 'memo' });
    expect(afterAdd(memoOnly, { kind: 'todo', category_id: null }).filter).toBe('all');
    expect(afterAdd(memoOnly, { kind: 'memo', category_id: null }).filter).toBe('memo');
  });

  it('보고 있는 카테고리와 다른 곳에 추가하면 전체로 이동한다', () => {
    const seoul = state({ view: 'seoul', composeCategory: 'home' });
    expect(afterAdd(seoul, { kind: 'todo', category_id: 'home' })).toMatchObject({
      view: null,
      composeCategory: null,
    });
    expect(afterAdd(seoul, { kind: 'todo', category_id: null }).view).toBeNull();
    expect(afterAdd(seoul, { kind: 'todo', category_id: 'seoul' }).view).toBe('seoul');
  });

  it('전체에서는 어느 카테고리에 추가해도 전체에 머문다', () => {
    expect(afterAdd(state({ composeCategory: 'seoul' }), { kind: 'todo', category_id: 'seoul' })).toMatchObject({
      view: null,
      composeCategory: null,
    });
  });

  it('추가 후 draft만 비우고 모드는 유지, composeCategory는 현재 view로 돌아간다', () => {
    const before = state({ mode: 'memo', draft: '카페', view: 'seoul', composeCategory: 'seoul' });
    expect(afterAdd(before, { kind: 'memo', category_id: 'seoul' })).toEqual(
      state({ mode: 'memo', draft: '', view: 'seoul', composeCategory: 'seoul' }),
    );
  });
});

describe('카테고리', () => {
  it('setView는 composeCategory도 같은 카테고리로 맞춘다', () => {
    expect(setView(state(), 'seoul')).toMatchObject({ view: 'seoul', composeCategory: 'seoul' });
    expect(setView(state({ view: 'seoul', composeCategory: 'seoul' }), null)).toMatchObject({
      view: null,
      composeCategory: null,
    });
  });

  it('사라진 카테고리를 보고 있으면 전체로 돌아간다', () => {
    const seoul = state({ draft: '글', view: 'seoul', composeCategory: 'seoul' });
    expect(dropMissingCategory(seoul, ['home'])).toEqual(state({ draft: '글' }));
    expect(dropMissingCategory(seoul, ['home', 'seoul'])).toEqual(seoul);
  });

  it('고른 분류만 사라지면 보고 있는 카테고리로 돌아간다', () => {
    const picked = state({ view: 'home', composeCategory: 'seoul' });
    expect(dropMissingCategory(picked, ['home'])).toMatchObject({ view: 'home', composeCategory: 'home' });
  });
});

describe('keyAction', () => {
  it.each([
    ['할 일 Enter', key(), 'todo', 'submit'],
    ['할 일 Shift+Enter', key({ shift: true }), 'todo', null],
    ['할 일 mod+Enter', key({ mod: true }), 'todo', 'submit'],
    ['할 일 숫자판 Enter', key({ code: 'NumpadEnter' }), 'todo', 'submit'],
    ['메모 Enter', key(), 'memo', null],
    ['메모 mod+Enter', key({ mod: true }), 'memo', 'submit'],
    ['할 일 조합 중 Enter', key({ composing: true }), 'todo', null],
    ['메모 조합 중 mod+Enter', key({ composing: true, mod: true }), 'memo', null],
    ['mod+/', key({ key: '/', code: 'Slash', mod: true }), 'todo', 'toggle'],
    // 한글 자판에서는 key가 다를 수 있고, 마지막 글자는 거의 항상 조합 중이다.
    ['조합 중 mod+/', key({ key: 'Process', code: 'Slash', mod: true, composing: true }), 'memo', 'toggle'],
    ['그냥 /', key({ key: '/', code: 'Slash' }), 'todo', null],
    ['다른 글자', key({ key: 'a', code: 'KeyA' }), 'todo', null],
  ] as const)('%s', (_name, event, mode, expected) => {
    expect(keyAction(event, mode)).toBe(expected);
  });
});
