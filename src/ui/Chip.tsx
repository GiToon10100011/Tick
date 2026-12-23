import { Platform, Pressable, StyleSheet } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from './AppText';
import { useFocusRing } from './useFocusRing';

type Props = { label: string; selected: boolean; onPress: () => void };

/** 채우는 색은 주요 버튼에만 쓰므로, 선택은 테두리와 글자 색으로 나타낸다. */
export function Chip({ label, selected, onPress }: Props) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={selected}
      // 웹의 버튼은 선택을 aria-pressed로 알린다.
      {...(Platform.OS === 'web' ? { 'aria-pressed': selected } : null)}
      hitSlop={space[4]}
      onPress={onPress}
      {...focusProps}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.box,
        { borderColor: selected ? colors.title : colors.hairline },
        (hovered || pressed) && { backgroundColor: colors.hover },
        ring,
      ]}
    >
      <AppText role="ui" color={selected ? 'title' : 'secondary'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.tag,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: space[16],
  },
});
