import { Pressable, StyleSheet } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from './AppText';
import { useFocusRing } from './useFocusRing';

type Props = {
  label: string;
  onPress: () => void;
  /** primary는 화면당 하나만 쓴다(docs/design.md) */
  variant: 'primary' | 'ghost';
  disabled?: boolean;
};

export function Button({ label, onPress, variant, disabled = false }: Props) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
  const primary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      {...focusProps}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.box,
        primary && { backgroundColor: colors.action },
        !primary && (hovered || pressed) && { backgroundColor: colors.hover },
        primary && pressed && styles.pressed,
        disabled && styles.disabled,
        ring,
      ]}
    >
      <AppText role="ui" color={primary ? 'onAction' : 'body'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    borderRadius: radius.control,
    justifyContent: 'center',
    paddingHorizontal: space[16],
    paddingVertical: space[10],
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
});
