import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/useTheme';

/** 목록을 올렸을 때 글자가 시계나 배터리 표시와 겹치지 않게 가린다. */
export function StatusBarCover() {
  const { colors } = useTheme();
  const { top } = useSafeAreaInsets();
  return <View style={[styles.cover, { backgroundColor: colors.bg, height: top }]} />;
}

const styles = StyleSheet.create({
  cover: { left: 0, pointerEvents: 'none', position: 'absolute', right: 0, top: 0 },
});
