import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { inputColor } from '@/theme/inputColor';
import { maxScale, radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from './AppText';

type Props = Omit<TextInputProps, 'style' | 'ref'> & {
  label: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({ label, onFocus, onBlur, ...rest }: Props) {
  const { colors, scheme } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <AppText role="ui">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        keyboardAppearance={scheme}
        maxFontSizeMultiplier={maxScale.body}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.focus}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          rest.multiline && styles.multiline,
          {
            backgroundColor: colors.surface,
            borderColor: focused ? colors.focus : colors.hairline,
            color: inputColor(colors),
          },
        ]}
      />
    </View>
  );
}

// iOS의 TextInput은 lineHeight를 주면 글자가 아래로 치우친다.
const { lineHeight: _, ...text } = type.body;

const styles = StyleSheet.create({
  field: { gap: space[6] },
  input: {
    ...text,
    borderRadius: radius.control,
    borderWidth: 1,
    minHeight: space[48],
    // 웹의 기본 외곽선 대신 테두리 색으로 포커스를 보여 준다. 기본값인 auto는 두께가 0이어도 그려진다.
    outlineStyle: 'solid',
    outlineWidth: 0,
    paddingHorizontal: space[12],
  },
  multiline: { minHeight: 144, paddingVertical: space[12] },
});
