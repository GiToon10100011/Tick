import Feather from '@expo/vector-icons/Feather';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from './AppText';
import type { IconName } from './IconButton';
import { useFocusRing } from './useFocusRing';

type Props = {
  label: string;
  onPress: () => void;
  /** 여럿 가운데 하나를 고르는 행에만 준다. */
  selected?: boolean;
  icon?: IconName;
};

/** 시트 안에서 한 줄을 모두 차지하는 선택지. */
export function OptionRow({ label, onPress, selected, icon }: Props) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={selected}
      {...(Platform.OS === 'web' && selected !== undefined ? { 'aria-pressed': selected } : null)}
      onPress={onPress}
      {...focusProps}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.row,
        (hovered || pressed) && { backgroundColor: colors.hover },
        ring,
      ]}
    >
      {icon && <Feather name={icon} size={18} color={colors.secondary} />}
      <AppText role="body" color={selected ? 'title' : 'body'} numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
      {selected && <Feather name="check" size={18} color={colors.title} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderRadius: radius.control,
    flexDirection: 'row',
    gap: space[12],
    minHeight: 44,
    paddingHorizontal: space[12],
  },
  label: { flex: 1 },
});
