import { useWindowDimensions } from 'react-native';

import { WIDE } from '@/theme/tokens';

/** 창이 사이드바를 함께 놓을 만큼 넓은지. */
export function useIsWide(): boolean {
  return useWindowDimensions().width >= WIDE;
}
