import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUi } from '../uiStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const ui = () => useUi.getState();
const tick = () => new Promise<void>((r) => setImmediate(r));

beforeEach(async () => {
  useUi.setState(useUi.getInitialState(), true);
  await tick();
  await AsyncStorage.clear();
});

const saved = async () => JSON.parse((await AsyncStorage.getItem('tick:ui')) ?? 'null')?.state;

describe('useUi', () => {
  it('주인, 모드, 글, 고치던 내용, 필터, 보고 있는 카테고리, 정렬, 테마만 저장한다', async () => {
    ui().enterAccount('u1');
    ui().setView('seoul');
    ui().setFilter('memo');
    ui().setDraft('을지로 카페');
    ui().setEdit('a', { text: '여권 사진 찍기' });
    ui().setSortActive('nameAsc');
    ui().setSortArchive('dateAsc');
    ui().setTheme('dark');
    ui().focusComposer();
    await tick();
    expect(await saved()).toEqual({
      owner: 'u1',
      mode: 'memo',
      draft: '을지로 카페',
      edits: { a: { text: '여권 사진 찍기' } },
      filter: 'memo',
      view: 'seoul',
      sortActive: 'nameAsc',
      sortArchive: 'dateAsc',
      theme: 'dark',
    });
  });

  it('목록은 오래된 것부터, 아카이브는 최근 것부터, 테마는 시스템을 따르며 시작한다', () => {
    expect(ui()).toMatchObject({ sortActive: 'dateAsc', sortArchive: 'dateDesc', theme: 'system' });
  });

  it('다시 열면 고른 정렬과 테마로 돌아온다', async () => {
    const state = { sortActive: 'dateDesc', sortArchive: 'nameAsc', theme: 'light' };
    await AsyncStorage.setItem('tick:ui', JSON.stringify({ state, version: 0 }));
    await useUi.persist.rehydrate();
    expect(ui()).toMatchObject(state);
  });

  it('계정을 떠나도 정렬과 테마는 이 기기의 설정으로 남는다', () => {
    const settings = { sortActive: 'nameAsc', sortArchive: 'dateAsc', theme: 'dark' } as const;
    ui().setSortActive(settings.sortActive);
    ui().setSortArchive(settings.sortArchive);
    ui().setTheme(settings.theme);
    ui().leaveAccount();
    expect(ui()).toMatchObject(settings);
  });

  it('다시 열면 쓰던 상태로 돌아오고 분류는 보고 있던 카테고리를 따른다', async () => {
    await AsyncStorage.setItem(
      'tick:ui',
      JSON.stringify({ state: { mode: 'memo', draft: '쓰던 글', filter: 'all', view: 'seoul' }, version: 0 }),
    );
    await useUi.persist.rehydrate();
    expect(ui()).toMatchObject({
      mode: 'memo',
      draft: '쓰던 글',
      filter: 'all',
      view: 'seoul',
      composeCategory: 'seoul',
    });
  });

  it.each([
    ['깨진 JSON', '{"state":'],
    [
      '모르는 값',
      JSON.stringify({
        state: { mode: 'note', draft: 3, filter: 'x', view: 7, sortActive: 'size', sortArchive: 1, theme: 'sepia' },
        version: 0,
      }),
    ],
    ['빈 상태', JSON.stringify({ version: 0 })],
  ])('저장된 값이 %s이어도 기본값으로 열린다', async (_name, raw) => {
    await AsyncStorage.setItem('tick:ui', raw);
    await useUi.persist.rehydrate();
    expect(useUi.persist.hasHydrated()).toBe(true);
    expect(ui()).toMatchObject({
      mode: 'todo',
      draft: '',
      filter: 'all',
      view: null,
      composeCategory: null,
      sortActive: 'dateAsc',
      sortArchive: 'dateDesc',
      theme: 'system',
    });
  });

  it('고치던 내용은 항목마다 따로 모으고 하나씩 지운다', () => {
    ui().setEdit('a', { text: '여권 사진 찍기' });
    ui().setEdit('b', { kind: 'memo' });
    ui().setEdit('a', { category_id: null });
    expect(ui().edits).toEqual({
      a: { text: '여권 사진 찍기', category_id: null },
      b: { kind: 'memo' },
    });
    ui().clearEdit('a');
    expect(ui().edits).toEqual({ b: { kind: 'memo' } });
  });

  it('다시 열면 고치던 내용이 돌아오고 모르는 값과 비운 본문은 버린다', async () => {
    const edits = {
      a: { text: '여권 사진 찍기', kind: 'memo', category_id: 'seoul' },
      b: { category_id: null, extra: 1 },
      c: { text: '  ' },
      d: { text: 3, kind: 'note', category_id: 7 },
      e: null,
      f: 'x',
    };
    await AsyncStorage.setItem('tick:ui', JSON.stringify({ state: { edits }, version: 0 }));
    await useUi.persist.rehydrate();
    expect(ui().edits).toEqual({
      a: { text: '여권 사진 찍기', kind: 'memo', category_id: 'seoul' },
      b: { category_id: null },
    });
  });

  it.each([
    ['없어도', undefined],
    ['목록이어도', ['x']],
    ['글자여도', 'x'],
  ])('저장본의 고치던 내용이 %s 열린다', async (_name, edits) => {
    await AsyncStorage.setItem(
      'tick:ui',
      JSON.stringify({ state: { mode: 'memo', edits }, version: 0 }),
    );
    await useUi.persist.rehydrate();
    expect(ui()).toMatchObject({ mode: 'memo', edits: {} });
  });

  it('저장소를 읽지 못해도 열기를 끝낸다', async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('disk'));
    await useUi.persist.rehydrate();
    expect(useUi.persist.hasHydrated()).toBe(true);
    expect(ui().mode).toBe('todo');
  });

  it('focusComposer는 부를 때마다 새 값을 만든다', () => {
    const before = ui().focusToken;
    ui().focusComposer();
    ui().focusComposer();
    expect(ui().focusToken).toBe(before + 2);
  });

  it('계정을 떠나면 쓰던 글과 보던 곳을 지우고 모드만 남긴다', async () => {
    ui().setView('seoul');
    ui().setFilter('memo');
    ui().setDraft('비밀 메모');
    ui().setEdit('a', { text: '고치던 비밀 메모' });
    ui().leaveAccount();
    expect(ui().edits).toEqual({});
    expect(ui()).toMatchObject({ mode: 'memo', draft: '', filter: 'all', view: null, composeCategory: null });
    await tick();
    expect(await AsyncStorage.getItem('tick:ui')).not.toContain('비밀 메모');
  });

  it('계정을 떠나면 다음 계정에서 키보드가 저절로 열리지 않는다', () => {
    ui().focusComposer();
    ui().leaveAccount();
    expect(ui().focusToken).toBe(0);
  });
});

describe('저장본의 주인', () => {
  const mine = { owner: 'u1', mode: 'memo', draft: '비밀 메모', filter: 'memo', view: 'seoul' };
  const put = (state: object) => AsyncStorage.setItem('tick:ui', JSON.stringify({ state, version: 0 }));
  const cleared = { mode: 'memo', draft: '', filter: 'all', view: null, composeCategory: null };

  it('같은 계정으로 들어오면 쓰던 상태를 그대로 쓴다', async () => {
    await put(mine);
    await useUi.persist.rehydrate();
    ui().enterAccount('u1');
    expect(ui()).toMatchObject({ mode: 'memo', draft: '비밀 메모', filter: 'memo', view: 'seoul' });
  });

  it('다른 계정으로 들어오면 모드만 남기고 기기에서도 지운다', async () => {
    await put(mine);
    await useUi.persist.rehydrate();
    ui().enterAccount('u2');
    expect(ui()).toMatchObject(cleared);
    await tick();
    expect(await saved()).toMatchObject({ owner: 'u2', mode: 'memo', draft: '', filter: 'all', view: null });
  });

  it('주인이 적히지 않은 저장본은 버린다', async () => {
    await put({ ...mine, owner: undefined });
    await useUi.persist.rehydrate();
    ui().enterAccount('u1');
    expect(ui()).toMatchObject(cleared);
  });

  it('저장본을 읽기 전에 다른 계정으로 들어와도 앞 계정의 글이 돌아오지 않는다', async () => {
    await put(mine);
    const reading = useUi.persist.rehydrate();
    ui().enterAccount('u2');
    await reading;
    expect(ui()).toMatchObject(cleared);
  });

  it('저장본을 읽기 전에 같은 계정으로 들어와도 쓰던 글이 기기에 남는다', async () => {
    await put(mine);
    const reading = useUi.persist.rehydrate();
    ui().enterAccount('u1');
    await reading;
    await tick();
    expect(ui().draft).toBe('비밀 메모');
    expect(await saved()).toMatchObject(mine);
  });

  it('계정을 떠나면 열려 있던 카테고리 시트가 닫힌다', async () => {
    await put(mine);
    await useUi.persist.rehydrate();
    ui().showCategories(true);
    ui().leaveAccount();
    expect(ui().categoriesOpen).toBe(false);
  });

  it('지우기에 실패한 글도 다음 계정에는 보이지 않는다', async () => {
    await put(mine);
    await useUi.persist.rehydrate();
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk'));
    ui().leaveAccount();
    await tick();
    expect((await saved()).draft).toBe('비밀 메모');

    await useUi.persist.rehydrate();
    ui().enterAccount('u2');
    expect(ui()).toMatchObject(cleared);
  });
});
