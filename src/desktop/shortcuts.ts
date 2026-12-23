export type Shortcut = 'toggleMode' | 'newTodo' | 'newMemo' | 'openCategories';

interface KeyPress {
  /** 자판에서의 자리. 한글 상태의 T는 key가 'ㅅ'으로 오므로 글자로 판단하지 않는다. */
  code: string;
  /** Mac은 ⌘, 그 외는 Ctrl. */
  mod: boolean;
  alt: boolean;
  shift: boolean;
  composing: boolean;
}

interface Context {
  /** 글을 쓰는 칸에 초점이 있다. */
  typing: boolean;
  /** 시트나 편집 카드가 화면을 덮고 있다. */
  overlay: boolean;
}

/** 이 키를 단축키로 쓸지 정한다. null이면 브라우저와 입력칸에 그대로 넘긴다. */
export function resolveShortcut(e: KeyPress, { typing, overlay }: Context): Shortcut | null {
  if (e.alt || e.shift) return null;
  if (e.mod) {
    // 시트가 열려 있어도 받는다. 넘기면 Windows의 Ctrl K가 주소창으로 초점을 옮긴다.
    if (e.code === 'KeyK') return 'openCategories';
    return e.code === 'Slash' && !overlay ? 'toggleMode' : null;
  }
  if (typing || overlay || e.composing) return null;
  if (e.code === 'KeyT') return 'newTodo';
  return e.code === 'KeyM' ? 'newMemo' : null;
}
