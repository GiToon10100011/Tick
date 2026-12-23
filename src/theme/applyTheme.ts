import { Appearance } from 'react-native';

import type { ThemeSetting } from '@/compose/uiStore';

/** 우리가 그리지 않는 것(자판, 알림창)도 고른 테마를 따르게 한다. */
export function applyTheme(theme: ThemeSetting): void {
  Appearance.setColorScheme(theme === 'system' ? 'auto' : theme);
}
