import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoginNotice } from '@/auth/LoginNotice';
import { requestSignOut } from '@/auth/requestSignOut';
import { Composer } from '@/compose/Composer';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { ItemList } from '@/list/ItemList';
import { KindFilter } from '@/list/KindFilter';
import { space, WIDE } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Snackbar } from '@/ui/Snackbar';

export default function Home() {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WIDE;
  const view = useUi((s) => s.view);
  const categoryName = useData((s) => s.view.categories.find((c) => c.id === view)?.name);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setError(null);
    try {
      await requestSignOut();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior="padding"
      // 입력창 아래에 이미 안전 영역만큼 여백이 있으므로 키보드 위로는 8px만 띄운다.
      keyboardVerticalOffset={Math.min(0, space[8] - insets.bottom)}
      style={styles.screen}
    >
      <ItemList
        addedId={addedId}
        header={
          <>
            <AppText role={wide ? 'headingLg' : 'heading'} accessibilityRole="header">
              {categoryName ?? '전체'}
            </AppText>
            <LoginNotice />
            <KindFilter />
          </>
        }
        // 로그아웃은 Task 11에서 설정 화면으로 옮긴다.
        footer={
          <>
            {error !== null && (
              <AppText role="ui" color="title" accessibilityRole="alert">
                {error}
              </AppText>
            )}
            <Button variant="ghost" label="로그아웃" onPress={() => void signOut()} />
          </>
        }
      />
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, space[12]) }]}>
        <Snackbar />
        <Composer onAdd={(item) => setAddedId(item.id)} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  composer: { paddingHorizontal: space[12], paddingTop: space[8] },
});
