import { DynamicColorIOS, type ColorValue } from 'react-native';

import { dark, light, type Palette } from './tokens';

const title = DynamicColorIOS({ light: light.title, dark: dark.title });

/**
 * 입력칸의 글자색.
 *
 * 한국어 키보드를 쓰면 React Native는 색만 바뀐 것을 이미 쓴 글자에 반영하지 않는다.
 * 두 색을 함께 넘겨 iOS가 화면 모드에 맞춰 직접 바꾸게 한다.
 */
export function inputColor(_colors: Palette): ColorValue {
  return title;
}
