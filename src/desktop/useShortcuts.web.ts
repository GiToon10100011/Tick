import { router } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/auth/authStore';
import { useUi } from '@/compose/uiStore';

import { isMac, platform } from './modKey';
import { resolveShortcut, type Shortcut } from './shortcuts';

const FIELDS = 'input, textarea, select, [contenteditable="true"]';
const AUTH_PATHS = ['/login', '/signup'];

const atHome = () => window.location.pathname === '/';

function goHome() {
  if (!atHome()) router.dismissTo('/');
}

function run(shortcut: Shortcut) {
  const ui = useUi.getState();
  if (shortcut === 'toggleMode') {
    // 입력창이 없는 화면에서는 바뀐 모드가 보이지 않는다.
    if (atHome()) ui.toggleMode();
    return;
  }
  if (shortcut === 'openCategories') {
    ui.showCategories(true);
  } else {
    ui.setMode(shortcut === 'newTodo' ? 'todo' : 'memo');
    ui.focusComposer();
  }
  goHome();
}

/** 데스크톱 단축키를 창 하나에서 모두 처리한다. */
export function useShortcuts() {
  useEffect(() => {
    /** 단축키로 쓴 뒤 아직 떼지 않은 키. */
    let held: string | null = null;

    function onKeyDown(e: KeyboardEvent) {
      if (e.repeat && e.code === held) {
        // T를 길게 누르면 막 초점을 받은 입력창에 t가 이어서 찍힌다.
        e.preventDefault();
        return;
      }
      held = null;
      if (useAuth.getState().userId === null || AUTH_PATHS.includes(window.location.pathname)) return;

      const field = document.activeElement?.matches(FIELDS) ? (document.activeElement as HTMLElement) : null;
      // 시트와 편집 카드는 모두 RNW Modal이고, 열려 있는 동안 이 속성이 있다.
      const overlay = document.querySelector('[aria-modal="true"]') !== null;

      // 시트는 Modal이 스스로 닫는다. 조합 중의 Esc는 조합을 끝내는 키다.
      if (e.code === 'Escape' && field && !overlay && !e.isComposing) {
        field.blur();
        return;
      }

      const [mod, other] = isMac(platform) ? [e.metaKey, e.ctrlKey] : [e.ctrlKey, e.metaKey];
      const shortcut = resolveShortcut(
        {
          code: e.code,
          mod,
          // Mac의 Ctrl이나 Windows 키와 함께 누른 것은 우리 단축키가 아니다.
          alt: e.altKey || other,
          shift: e.shiftKey,
          composing: e.isComposing,
        },
        { typing: field !== null, overlay },
      );
      if (!shortcut) return;
      e.preventDefault();
      held = e.code;
      if (!overlay) run(shortcut);
    }

    // 입력칸이 keydown을 위로 올려 보내지 않으므로 내려가는 길에서 받는다.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
}
