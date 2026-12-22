import { useColorScheme } from 'react-native';

import { dark, light, type Palette } from './tokens';

export type Scheme = 'light' | 'dark';

/** 현재 테마. 지금은 시스템 설정만 따른다. */
export function useTheme(): { colors: Palette; scheme: Scheme } {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { colors: scheme === 'dark' ? dark : light, scheme };
}
