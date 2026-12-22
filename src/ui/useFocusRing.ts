import { useState } from 'react';
import { Platform, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/useTheme';

/** 웹에서 키보드로 포커스했을 때만 2px 외곽선을 그린다. 마우스 클릭에는 나타나지 않는다. */
export function useFocusRing() {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);

  if (Platform.OS !== 'web') return { ring: undefined, focusProps: {} };

  const ring: ViewStyle = {
    outlineColor: colors.focus,
    outlineStyle: 'solid',
    outlineWidth: visible ? 2 : 0,
    outlineOffset: 2,
  };
  const focusProps = {
    onFocus: (e: { target: unknown }) =>
      setVisible((e.target as HTMLElement).matches(':focus-visible')),
    onBlur: () => setVisible(false),
  };
  return { ring, focusProps };
}
