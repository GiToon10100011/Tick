import type { ThemeSetting } from '@/compose/uiStore';

/** 우리가 그리지 않는 것(스크롤 막대, 입력칸)도 고른 테마를 따르게 한다. */
export function applyTheme(theme: ThemeSetting): void {
  document.documentElement.style.colorScheme = theme === 'system' ? 'light dark' : theme;
}
