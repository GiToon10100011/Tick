import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/authStore';
import { requestSignOut } from '@/auth/requestSignOut';
import { CategoryManager } from '@/categories/CategoryManager';
import { useUi, type ThemeSetting } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { COLUMN, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { IconButton } from '@/ui/IconButton';
import { StatusBarCover } from '@/ui/StatusBarCover';

const THEMES: { theme: ThemeSetting; label: string }[] = [
  { theme: 'system', label: '시스템' },
  { theme: 'light', label: '라이트' },
  { theme: 'dark', label: '다크' },
];

export default function Settings() {
  const insets = useSafeAreaInsets();
  const email = useAuth((s) => s.email);
  const theme = useUi((s) => s.theme);
  const rejected = useData((s) => s.ops.filter((op) => op.error !== undefined).length);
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
    <View style={styles.screen}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space[24], paddingBottom: Math.max(insets.bottom, space[24]) },
        ]}
      >
        <View style={styles.header}>
          <IconButton icon="arrow-left" label="뒤로" onPress={() => router.dismissTo('/')} />
          <AppText role="heading" accessibilityRole="header">
            설정
          </AppText>
        </View>

        {rejected > 0 && (
          <Section title="동기화">
            <AppText role="body">{`동기화하지 못한 변경이 ${rejected}개 있어요.`}</AppText>
            <View style={styles.row}>
              <Button variant="ghost" label="다시 시도" onPress={() => useData.getState().retryRejected()} />
            </View>
          </Section>
        )}

        <Section title="테마">
          <View style={styles.row}>
            {THEMES.map((t) => (
              <Chip
                key={t.theme}
                label={t.label}
                selected={t.theme === theme}
                onPress={() => useUi.getState().setTheme(t.theme)}
              />
            ))}
          </View>
        </Section>

        <Section title="카테고리">
          <CategoryManager />
        </Section>

        <Section title="계정">
          <AppText role="body">{email}</AppText>
          {error !== null && (
            <AppText role="ui" color="title" accessibilityRole="alert">
              {error}
            </AppText>
          )}
          <View style={styles.signOut}>
            <Button variant="ghost" label="로그아웃" onPress={() => void signOut()} />
          </View>
        </Section>
      </ScrollView>
      <StatusBarCover />
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText role="subheading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    alignSelf: 'center',
    gap: space[40],
    maxWidth: COLUMN,
    paddingHorizontal: space[24],
    width: '100%',
  },
  // 화살표의 왼쪽 끝이 본문과 같은 24px에 오도록 버튼의 안쪽 여백만큼 당긴다.
  header: { alignItems: 'center', flexDirection: 'row', gap: space[4], marginLeft: -space[12] },
  section: { gap: space[12] },
  row: { flexDirection: 'row', gap: space[8] },
  // 배경이 없는 버튼이라 글자가 이메일과 같은 선에 오도록 안쪽 여백만큼 당긴다.
  signOut: { flexDirection: 'row', marginLeft: -space[16] },
});
