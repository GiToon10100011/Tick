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
  it('모드, 글, 필터, 보고 있는 카테고리만 저장한다', async () => {
    ui().setView('seoul');
    ui().setFilter('memo');
    ui().setDraft('을지로 카페');
    ui().focusComposer();
    await tick();
    expect(await saved()).toEqual({ mode: 'memo', draft: '을지로 카페', filter: 'memo', view: 'seoul' });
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
    ['모르는 값', JSON.stringify({ state: { mode: 'note', draft: 3, filter: 'x', view: 7 }, version: 0 })],
    ['빈 상태', JSON.stringify({ version: 0 })],
  ])('저장된 값이 %s이어도 기본값으로 열린다', async (_name, raw) => {
    await AsyncStorage.setItem('tick:ui', raw);
    await useUi.persist.rehydrate();
    expect(useUi.persist.hasHydrated()).toBe(true);
    expect(ui()).toMatchObject({ mode: 'todo', draft: '', filter: 'all', view: null, composeCategory: null });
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
    ui().leaveAccount();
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
