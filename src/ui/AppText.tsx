import { Text, type TextProps } from 'react-native';

import { maxScale, type, type Palette, type TypeRole } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = Omit<TextProps, 'role'> & { role: TypeRole; color?: keyof Palette };

const defaultColor: Record<TypeRole, keyof Palette> = {
  caption: 'secondary',
  ui: 'body',
  body: 'body',
  subheading: 'title',
  headingSm: 'title',
  heading: 'title',
  headingLg: 'title',
};

export function AppText({ role, color, style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={maxScale[role]}
      {...rest}
      style={[type[role], { color: colors[color ?? defaultColor[role]] }, style]}
    />
  );
}
