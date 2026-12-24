import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Crossfade } from './Crossfade';
import { isLineIcon, LineIcon } from './LineIcon';
import { useFocusRing } from './useFocusRing';

export type IconName = ComponentProps<typeof Feather>['name'];

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  filled?: boolean;
  disabled?: boolean;
};

export function IconButton({ icon, label, onPress, filled = false, disabled = false }: Props) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
  const look = { size: filled ? 24 : 20, color: filled ? colors.onAction : colors.body };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      {...focusProps}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.box,
        filled && { backgroundColor: colors.action },
        !filled && (hovered || pressed) && { backgroundColor: colors.hover },
        filled && pressed && styles.pressed,
        disabled && styles.disabled,
        ring,
      ]}
    >
      <Crossfade id={icon}>
        {isLineIcon(icon) ? <LineIcon name={icon} {...look} /> : <Feather name={icon} {...look} />}
      </Crossfade>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    borderRadius: radius.control,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
});
