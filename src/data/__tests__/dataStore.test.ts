import AsyncStorage from '@react-native-async-storage/async-storage';

import { connectSync, useData, type StoreSide } from '../dataStore';
import type { Item, Snapshot } from '../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const NOW = new Date('2026-04-07T03:00:00.000Z');

const item = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  user_id: 'u1',
  text: id,
  kind: 'todo',
  category_id: null,
  is_archived: false,
  created_at: '2026-04-01T00:00:00.000Z',
  done_at: null,
  ...over,
});
const snapshot = (...items: Item[]): Snapshot => ({ items, categories: [] });
const todo = (text: string) => ({ text, kind: 'todo' as const, category_id: null });

const data = () => useData.getState();
const texts = () => data().view.items.map((i) => i.text);

/** 동기화 엔진 자리. 스토어가 언제 무엇을 부르는지만 본다. */
const engine = { sync: jest.fn(async () => {}), start: jest.fn(), stop: jest.fn() };
let connectedAs: string | undefined;
let side: StoreSide;

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  connectSync((userId, store) => {
    connectedAs = userId;
    side = store;
    return engine;
  });
  await data().open('reset'); // 앞 테스트의 저장이 끝나기를 기다린다.
  data().close();
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

afterEach(() => {
  data().close();
  jest.useRealTimers();
});

describe('쓰기', () => {
  beforeEach(() => data().open('u1'));

  test('추가하면 즉시 view에 보이고 outbox에 1건 쌓인다', () => {
    const added = data().addItem({ text: '여권 사진 찾기', kind: 'memo', category_id: 'c1' });

    expect(added?.id).toMatch(UUID);
    expect(data().view.items).toEqual([
      {
        id: added?.id,
        user_id: 'u1',
        text: '여권 사진 찾기',
        kind: 'memo',
        category_id: 'c1',
        is_archived: false,
        created_at: '2026-04-07T03:00:00.000Z',
        done_at: null,
      },
    ]);
    expect(data().ops).toEqual([
      { opId: expect.stringMatching(UUID), table: 'todos', id: added?.id, type: 'insert', row: added },
    ]);
  });

  test('공백만 있는 글은 추가하지 않는다', () => {
    expect(data().addItem(todo(' \n\t '))).toBeNull();
    expect(data().ops).toEqual([]);
  });

  test('앞뒤 공백은 다듬고 가운데 줄바꿈은 유지한다', () => {
    expect(data().addItem(todo('  을지로 카페\n\n 2층 \n'))?.text).toBe('을지로 카페\n\n 2층');
  });

  test('완료는 is_archived와 done_at을 함께 바꾸고, 복구는 done_at을 null로 되돌린다', () => {
    side.setBase(snapshot(item('a')));

    data().archiveItem('a');
    expect(data().view.items[0]).toMatchObject({
      is_archived: true,
      done_at: '2026-04-07T03:00:00.000Z',
    });

    data().restoreItem('a');
    expect(data().view.items[0]).toMatchObject({ is_archived: false, done_at: null });
    expect(data().ops).toMatchObject([
      { type: 'patch', patch: { is_archived: true, done_at: '2026-04-07T03:00:00.000Z' } },
      { type: 'patch', patch: { is_archived: false, done_at: null } },
    ]);
  });

  test('고친 글도 다듬고, 바꿀 것이 없거나 비운 글은 보내지 않는다', () => {
    side.setBase(snapshot(item('a')));

    data().updateItem('a', { text: '   ' });
    data().updateItem('a', {});
    data().updateItem('없는 항목', { text: '새 글' });
    expect(data().ops).toEqual([]);

    data().updateItem('a', { text: ' 새 글 ', kind: 'memo' });
    expect(data().ops).toMatchObject([{ id: 'a', type: 'patch', patch: { text: '새 글', kind: 'memo' } }]);
    expect(data().view.items[0]).toMatchObject({ text: '새 글', kind: 'memo' });
  });

  test('삭제하면 view에서 사라진다', () => {
    side.setBase(snapshot(item('a'), item('b')));
    data().deleteItem('a');
    expect(texts()).toEqual(['b']);
    expect(data().ops).toMatchObject([{ table: 'todos', id: 'a', type: 'delete' }]);
  });

  test('지운 항목을 되살리면 그대로 돌아온다', () => {
    const done = item('a', { is_archived: true, done_at: '2026-04-02T00:00:00.000Z' });
    side.setBase(snapshot(done, item('b')));

    data().deleteItem('a');
    data().undeleteItem(done);

    expect(data().view.items.find((i) => i.id === 'a')).toEqual(done);
    expect(data().ops).toMatchObject([
      { table: 'todos', id: 'a', type: 'delete' },
      { table: 'todos', id: 'a', type: 'insert', row: done },
    ]);
  });

  test('두 번 되살려도 하나만 남는다', () => {
    side.setBase(snapshot(item('a')));
    data().deleteItem('a');
    data().undeleteItem(item('a'));
    data().undeleteItem(item('a'));
    expect(texts()).toEqual(['a']);
  });

  test('카테고리가 사라졌으면 미분류로 되살린다', () => {
    const { id } = data().addCategory('장보기');
    const added = data().addItem({ text: '우유', kind: 'todo', category_id: id })!;
    data().deleteItem(added.id);
    data().deleteCategory(id);

    data().undeleteItem(added);
    expect(data().view.items).toEqual([{ ...added, category_id: null }]);
  });

  test('다른 계정의 항목은 되살리지 않는다', () => {
    data().undeleteItem(item('a', { user_id: 'other' }));
    expect(data().ops).toEqual([]);
    expect(data().view.items).toEqual([]);
  });

  test('카테고리는 맨 뒤에 추가되고, 지우면 안의 항목은 남는다', () => {
    const first = data().addCategory(' 서울 올라갔을 때 ');
    const second = data().addCategory('장보기');
    expect(first).toMatchObject({ name: '서울 올라갔을 때', position: 0, user_id: 'u1' });
    expect(second.position).toBe(1);

    data().updateCategory(second.id, { name: '마트' });
    expect(data().view.categories.map((c) => c.name)).toEqual(['서울 올라갔을 때', '마트']);

    data().addItem({ text: '여권', kind: 'todo', category_id: first.id });
    data().deleteCategory(first.id);
    expect(data().view.categories.map((c) => c.name)).toEqual(['마트']);
    expect(data().view.items).toMatchObject([{ text: '여권', category_id: null }]);
  });
});

describe('동기화 결과', () => {
  beforeEach(() => data().open('u1'));

  test('보낸 글은 서버 목록을 다시 받기 전에도 화면에 남는다', () => {
    data().addItem(todo('보낸 글'));
    data().addItem(todo('아직 안 보낸 글'));

    side.settle([data().ops[0].opId], {});

    expect(data().ops).toHaveLength(1);
    expect(data().base.items.map((i) => i.text)).toEqual(['보낸 글']);
    expect(texts()).toEqual(['보낸 글', '아직 안 보낸 글']);
  });

  test('거절된 작업은 이유를 달아 남기고, 다시 시도하면 지운다', () => {
    data().addItem(todo('거절될 글'));
    side.settle([], { [data().ops[0].opId]: '저장할 수 없는 내용입니다.' });

    expect(data().ops).toMatchObject([{ error: '저장할 수 없는 내용입니다.' }]);
    expect(texts()).toEqual(['거절될 글']);

    engine.sync.mockClear();
    data().retryRejected();
    expect(data().ops[0]).not.toHaveProperty('error');
    expect(engine.sync).toHaveBeenCalledTimes(1);
  });

  test('서버 목록을 새로 받아도 아직 보내지 않은 글은 남는다', () => {
    data().addItem(todo('내 글'));
    side.setBase(snapshot(item('다른 기기의 글')));
    expect(texts().sort()).toEqual(['내 글', '다른 기기의 글']);
  });

  test('글을 쓰면 바로 동기화를 부른다', () => {
    engine.sync.mockClear();
    data().addItem(todo('새 글'));
    expect(engine.sync).toHaveBeenCalledTimes(1);
    expect(side.getOps()).toEqual(data().ops);
  });
});

describe('열고 닫기', () => {
  test('다시 열어도 base와 ops가 복원된다', async () => {
    await data().open('u1');
    side.setBase(snapshot(item('서버 글')));
    data().addItem(todo('내 글'));
    const { base, ops } = data();

    // 저장이 끝나기를 기다리지 않고 닫았다가 바로 연다.
    data().close();
    expect(data()).toMatchObject({ userId: null, ops: [], view: { items: [], categories: [] } });
    await data().open('u1');

    expect(data()).toMatchObject({ userId: 'u1', base, ops });
    expect(texts()).toEqual(['서버 글', '내 글']);
    expect(JSON.parse((await AsyncStorage.getItem('tick:data:u1'))!)).toEqual({ base, ops });
  });

  test('다른 계정으로 열면 앞 계정의 데이터가 보이지 않는다', async () => {
    await data().open('u1');
    data().addItem(todo('u1의 글'));

    const opening = data().open('u2');
    expect(texts()).toEqual([]); // 읽는 동안에도 보이지 않는다.
    await opening;
    expect(texts()).toEqual([]);
    expect(connectedAs).toBe('u2');

    await data().open('u1');
    expect(texts()).toEqual(['u1의 글']);
  });

  test('늦게 읽힌 앞 계정의 저장본은 버린다', async () => {
    await data().open('u1');
    data().addItem(todo('u1의 글'));
    await data().open('u2');
    const saved = await AsyncStorage.getItem('tick:data:u1');
    let finishReading!: (raw: string | null) => void;
    jest.mocked(AsyncStorage.getItem).mockImplementationOnce(
      () => new Promise((resolve) => (finishReading = resolve)),
    );

    const slow = data().open('u1');
    await data().open('u2');
    finishReading(saved);
    await slow;

    expect(data().userId).toBe('u2');
    expect(texts()).toEqual([]);
  });

  test('저장본을 읽기 전에는 쓰기를 받지 않는다', async () => {
    const opening = data().open('u1');
    expect(data().userId).toBeNull();
    expect(data().addItem(todo('너무 이른 글'))).toBeNull();
    await opening;
    expect(data().ops).toEqual([]);
  });

  test('열면 동기화를 시작하고 닫으면 멈춘다', async () => {
    await data().open('u1');
    expect(engine.start).toHaveBeenCalledTimes(1);
    data().close();
    expect(engine.stop).toHaveBeenCalledTimes(1);
  });

  test('같은 계정으로 다시 열면 화면은 두고 동기화만 새로 시작한다', async () => {
    await data().open('u1');
    data().addItem(todo('내 글'));

    const opening = data().open('u1');
    expect(texts()).toEqual(['내 글']);
    await opening;
    expect(engine.stop).toHaveBeenCalledTimes(1);
    expect(engine.start).toHaveBeenCalledTimes(2);
  });

  test('저장본을 읽지 못하면 열지 않는다. 빈 목록으로 덮어쓰면 글을 잃는다', async () => {
    await AsyncStorage.setItem('tick:data:u1', '{"base":{"items":[],"categories":[]},"ops":[]}');
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('읽기 실패'));

    await expect(data().open('u1')).rejects.toThrow('읽기 실패');
    expect(data().userId).toBeNull();
    expect(engine.start).not.toHaveBeenCalled();
  });

  test('저장본이 깨졌으면 따로 남겨 두고 빈 목록으로 연다', async () => {
    await AsyncStorage.setItem('tick:data:u1', '{"base":{"items":[');

    await data().open('u1');
    expect(data().userId).toBe('u1');
    expect(texts()).toEqual([]);
    expect(await AsyncStorage.getItem('tick:data:u1:broken')).toBe('{"base":{"items":[');
  });

  test('저장에 한 번 실패해도 다음 변경은 저장한다', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await data().open('u1');
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('공간 부족'));
    data().addItem(todo('첫 글'));
    data().addItem(todo('둘째 글'));
    data().close();

    await data().open('u1');
    expect(texts()).toEqual(['첫 글', '둘째 글']);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('로그아웃한 계정 정리', () => {
  const saved = () => AsyncStorage.getItem('tick:data:u1');

  test('모두 보냈으면 이 기기에 남은 목록을 지운다', async () => {
    await data().open('u1');
    side.setBase(snapshot(item('서버 글')));
    // 저장이 끝나기를 기다리지 않는다. 늦게 끝난 저장이 목록을 되살리면 안 된다.
    await data().forget('u1');

    expect(data()).toMatchObject({ userId: null, view: { items: [], categories: [] } });
    expect(await saved()).toBeNull();
  });

  test('읽을 수 없어 따로 둔 복사본도 지운다', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await AsyncStorage.setItem('tick:data:u1', '{"base": 깨진 글');
    await data().open('u1');
    expect(await AsyncStorage.getItem('tick:data:u1:broken')).toBe('{"base": 깨진 글');
    await data().forget('u1');

    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    warn.mockRestore();
  });

  test('한 번도 열지 못한 읽을 수 없는 목록도 지운다', async () => {
    await AsyncStorage.setItem('tick:data:u1', '{"base": 깨진 글');
    await data().forget('u1');

    expect(await saved()).toBeNull();
  });

  test('보내지 못한 글이 있으면 그 글만 남기고 서버에서 받은 목록은 지운다', async () => {
    await data().open('u1');
    side.setBase(snapshot(item('서버 글')));
    data().addItem(todo('못 보낸 글'));
    await data().forget('u1');

    expect(await saved()).toContain('못 보낸 글');
    expect(await saved()).not.toContain('서버 글');
  });

  test('보내지 못한 글이 있으면 다시 열었을 때 이어서 보낸다', async () => {
    await data().open('u1');
    side.setBase(snapshot(item('서버 글')));
    const added = data().addItem(todo('못 보낸 글'));
    await data().forget('u1');
    expect(data().userId).toBeNull();

    await data().open('u1');
    expect(texts()).toEqual(['못 보낸 글']);
    expect(side.getOps()).toMatchObject([{ type: 'insert', id: added?.id }]);
  });

  test('화면이 먼저 닫혔어도 그 계정의 목록만 지운다', async () => {
    await data().open('u2');
    side.setBase(snapshot(item('다른 계정 글')));
    await data().open('u1');
    side.setBase(snapshot(item('서버 글')));
    data().close();
    await data().forget('u1');

    expect(await saved()).toBeNull();
    await data().open('u2');
    expect(texts()).toEqual(['다른 계정 글']);
  });

  test('그사이 다른 계정으로 들어왔으면 그 목록은 열어 둔다', async () => {
    await data().open('u1');
    await data().open('u2');
    side.setBase(snapshot(item('다른 계정 글')));
    await data().forget('u1');

    expect(data().userId).toBe('u2');
    expect(texts()).toEqual(['다른 계정 글']);
  });

  test('느린 저장이 나중에 끝나도 지운 목록이 되살아나지 않는다', async () => {
    await data().open('u1');
    const setItem = jest.mocked(AsyncStorage.setItem);
    const write = setItem.getMockImplementation()!;
    let finish!: () => void;
    const slow = new Promise<void>((resolve) => (finish = resolve));
    setItem.mockImplementationOnce(async (...args) => {
      await slow;
      return write(...args);
    });
    side.setBase(snapshot(item('서버 글')));

    const forgetting = data().forget('u1');
    await new Promise<void>((r) => setImmediate(r)); // 순서를 안 지키면 여기서 먼저 지운다
    finish();
    await forgetting;
    await new Promise<void>((r) => setImmediate(r));

    expect(await saved()).toBeNull();
  });

  test('지우지 못해도 로그아웃을 막지 않는다', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await data().open('u1');
    side.setBase(snapshot(item('서버 글')));
    jest.mocked(AsyncStorage.removeItem).mockRejectedValueOnce(new Error('disk'));

    await expect(data().forget('u1')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
