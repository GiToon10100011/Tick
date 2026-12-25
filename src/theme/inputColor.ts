import type { ColorValue } from 'react-native';

import type { Palette } from './tokens';

/** 입력칸의 글자색. */
export function inputColor(colors: Palette): ColorValue {
  return colors.title;
}
