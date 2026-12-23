import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '@/theme/tokens';

const WIDE = 768;

/** 로그인과 가입 화면의 틀. 폰에서는 위에서 시작하고 넓은 창에서는 가운데에 놓인다. */
export function AuthPage({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WIDE;
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.page,
        { paddingTop: insets.top + space[48], paddingBottom: insets.bottom + space[24] },
        wide && styles.centered,
      ]}
    >
      <View style={styles.column}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: space[24] },
  centered: { alignItems: 'center', justifyContent: 'center' },
  column: { maxWidth: 360, width: '100%' },
});
