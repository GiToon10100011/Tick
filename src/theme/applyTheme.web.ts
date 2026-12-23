import type { ThemeSetting } from '@/compose/uiStore';

import { dark, light } from './tokens';

/** 우리가 그리지 않는 것(스크롤 막대, 입력칸, 설치한 앱의 제목 표시줄)도 고른 테마를 따르게 한다. */
export function applyTheme(theme: ThemeSetting): void {
  document.documentElement.style.colorScheme = theme === 'system' ? 'light dark' : theme;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const isDark = theme === 'system' ? meta.media.includes('dark') : theme === 'dark';
    meta.content = (isDark ? dark : light).bg;
  }
}
