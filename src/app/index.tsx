import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoginNotice } from '@/auth/LoginNotice';
import { requestSignOut } from '@/auth/requestSignOut';
import { Composer } from '@/compose/Composer';
import { useData } from '@/data/dataStore';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';

/** 임시 목록. 로그인과 동기화를 확인하는 데 쓰고 Task 9에서 홈으로 바뀐다. */
export default function Home() {
  const insets = useSafeAreaInsets();
  const items = useData((s) => s.view.items);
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
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.screen}
        contentContainerStyle={[styles.page, { paddingTop: insets.top + space[24] }]}
      >
        <AppText role="heading" accessibilityRole="header">
          전체
        </AppText>
        <LoginNotice />
        <View style={styles.list}>
          {items
            .filter((item) => !item.is_archived)
            .map((item) => (
              <AppText key={item.id} role="body">
                {item.text}
              </AppText>
            ))}
        </View>
        {error !== null && (
          <AppText role="ui" color="title" accessibilityRole="alert">
            {error}
          </AppText>
        )}
        <Button variant="ghost" label="로그아웃" onPress={() => void signOut()} />
      </ScrollView>
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, space[12]) }]}>
        <Composer />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { gap: space[16], padding: space[24] },
  list: { gap: space[12] },
  composer: { paddingHorizontal: space[12], paddingTop: space[8] },
});
