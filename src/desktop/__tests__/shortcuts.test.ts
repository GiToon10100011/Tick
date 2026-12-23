import { resolveShortcut } from '../shortcuts';

type Event = Parameters<typeof resolveShortcut>[0];
type Context = Parameters<typeof resolveShortcut>[1];

const press = (event: Partial<Event> & { code: string }, ctx: Partial<Context> = {}) =>
  resolveShortcut(
    { mod: false, alt: false, shift: false, composing: false, ...event },
    { typing: false, overlay: false, ...ctx },
  );

const T = { code: 'KeyT' };
const M = { code: 'KeyM' };
const modSlash = { code: 'Slash', mod: true };
const modK = { code: 'KeyK', mod: true };

describe('resolveShortcut', () => {
  // 한글 자판에서 key는 'ㅅ', 'ㅡ'로 온다. 그래서 인자에 key가 없다.
  it('한글 상태에서도 T와 M이 동작한다', () => {
    expect(press(T)).toBe('newTodo');
    expect(press(M)).toBe('newMemo');
  });

  it('입력 중에는 T와 M을 가로채지 않는다', () => {
    expect(press(T, { typing: true })).toBeNull();
    expect(press(M, { typing: true })).toBeNull();
  });

  it('mod+KeyT는 브라우저에 맡긴다', () => {
    expect(press({ ...T, mod: true })).toBeNull();
    expect(press({ ...M, mod: true })).toBeNull();
  });

  it.each([false, true])('mod+Slash는 toggleMode (입력 중: %s)', (typing) => {
    expect(press(modSlash, { typing })).toBe('toggleMode');
  });

  it.each([false, true])('mod+KeyK는 openCategories (입력 중: %s)', (typing) => {
    expect(press(modK, { typing })).toBe('openCategories');
  });

  it('시트나 모달이 열려 있으면 T, M, mod+Slash는 null', () => {
    for (const typing of [false, true]) {
      expect(press(T, { overlay: true, typing })).toBeNull();
      expect(press(M, { overlay: true, typing })).toBeNull();
      expect(press(modSlash, { overlay: true, typing })).toBeNull();
    }
  });

  // 브라우저에 넘기면 Windows의 Ctrl K가 주소창으로 초점을 옮긴다.
  it('시트가 열려 있어도 mod+KeyK는 브라우저에 넘기지 않는다', () => {
    expect(press(modK, { overlay: true, typing: true })).toBe('openCategories');
  });

  it('조합 중이면 T와 M은 null', () => {
    expect(press({ ...T, composing: true })).toBeNull();
    expect(press({ ...M, composing: true })).toBeNull();
  });

  // 한글은 띄어 쓰기 전까지 마지막 글자가 늘 조합 중이라, 여기서 막으면 입력 중에 듣지 않는다.
  it('조합 중에도 mod 단축키는 동작한다', () => {
    expect(press({ ...modSlash, composing: true }, { typing: true })).toBe('toggleMode');
    expect(press({ ...modK, composing: true }, { typing: true })).toBe('openCategories');
  });

  it('Shift나 Alt를 함께 누르면 모두 null', () => {
    for (const event of [T, M, modSlash, modK]) {
      expect(press({ ...event, shift: true })).toBeNull();
      expect(press({ ...event, alt: true })).toBeNull();
    }
  });

  it('mod 없이 누른 / 와 K, 다른 글자는 null', () => {
    for (const code of ['Slash', 'KeyK', 'KeyA', 'Enter', 'Escape', 'Tab']) {
      expect(press({ code })).toBeNull();
    }
  });
});
