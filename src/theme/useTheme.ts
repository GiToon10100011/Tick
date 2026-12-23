import { useColorScheme } from 'react-native';

import { useUi } from '@/compose/uiStore';
import { dark, light, type Palette } from './tokens';

export type Scheme = 'light' | 'dark';

/** 현재 테마. 설정에서 고른 것이 없으면 시스템을 따른다. */
export function useTheme(): { colors: Palette; scheme: Scheme } {
  const system: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const chosen = useUi((s) => s.theme);
  const scheme = chosen === 'system' ? system : chosen;
  return { colors: scheme === 'dark' ? dark : light, scheme };
}
