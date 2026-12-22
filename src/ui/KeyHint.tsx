import { StyleSheet, Text, View } from 'react-native';

import { monoFont, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export function KeyHint({ keys }: { keys: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: colors.bg, borderColor: colors.hairline }]}>
      <Text style={[styles.text, { color: colors.body }]}>{keys}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignSelf: 'flex-start',
    borderRadius: radius.chip,
    borderWidth: 1,
    paddingHorizontal: space[10],
    paddingVertical: space[4],
  },
  text: { fontFamily: monoFont, fontSize: 13, lineHeight: 18 },
});
