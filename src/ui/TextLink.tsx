import { Link, type LinkProps } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { maxScale, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useFocusRing } from './useFocusRing';

type Props = Pick<LinkProps, 'href' | 'replace' | 'dismissTo'> & { label: string };

/** 글 안이나 버튼 아래에서 다른 화면으로 가는 링크 */
export function TextLink({ label, ...link }: Props) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
  const [hovered, setHovered] = useState(false);
  return (
    <Link
      {...link}
      {...focusProps}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      maxFontSizeMultiplier={maxScale.ui}
      style={[styles.link, { color: colors.focus, opacity: hovered ? 0.8 : 1 }, ring]}
    >
      {label}
    </Link>
  );
}

const styles = StyleSheet.create({
  link: { ...type.ui, alignSelf: 'flex-start', textDecorationLine: 'underline' },
});
