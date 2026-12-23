import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { type ComponentProps, useEffect, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useAuth } from '@/auth/authStore';
import { useSession } from '@/auth/useSession';
import { useUi } from '@/compose/uiStore';
import { connect } from '@/data/connect';
import { useShortcuts } from '@/desktop/useShortcuts';
import { applyTheme } from '@/theme/applyTheme';
import { fonts } from '@/theme/fonts';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { syncWidgets } from '@/widgets/syncWidgets';

SplashScreen.preventAutoHideAsync();
connect();
syncWidgets();

/** 편집은 웹에서 뒤에 목록이 보이는 카드로, iPhone에서 시트로 연다. */
const editOptions: ComponentProps<typeof Stack.Screen>['options'] =
  Platform.OS === 'web'
    ? {
        animation: 'none',
        contentStyle: { backgroundColor: 'transparent' },
        presentation: 'transparentModal',
      }
    : { presentation: 'modal' };

export default function RootLayout() {
  const { colors, scheme } = useTheme();
  const theme = useUi((s) => s.theme);
  const [loaded, error] = useFonts(fonts);
  const session = useSession();
  const signedIn = useAuth((s) => s.userId !== null);
  const needsLogin = useAuth((s) => s.needsLogin);
  // 글꼴을 못 받아도 앱은 열려야 한다. 이때는 시스템 글꼴로 보인다.
  // 저장된 모드를 다 읽은 뒤에 화면을 연다. 먼저 열면 링크가 고른 모드를 저장본이 덮는다.
  const uiReady = useSyncExternalStore(
    useUi.persist.onFinishHydration,
    useUi.persist.hasHydrated,
    useUi.persist.hasHydrated,
  );
  const ready = (loaded || error !== null) && session.ready && uiReady;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  useEffect(() => applyTheme(theme), [theme]);
  useShortcuts();

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {session.failed ? (
        <View style={[styles.failed, { backgroundColor: colors.bg }]}>
          <AppText role="subheading">저장된 내용을 읽지 못했어요</AppText>
          <Button variant="primary" label="다시 시도" onPress={session.retry} />
        </View>
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            // iPhone에서는 위의 StatusBar가 아니라 열린 화면이 글자색을 정한다.
            statusBarStyle: scheme === 'dark' ? 'light' : 'dark',
          }}
        >
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="index" />
            <Stack.Screen name="item/[id]" options={editOptions} />
            <Stack.Screen name="archive" />
            <Stack.Screen name="settings" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn || needsLogin}>
            <Stack.Screen name="(auth)/login" />
            <Stack.Screen name="(auth)/signup" />
          </Stack.Protected>
          <Stack.Screen name="compose" options={{ animation: 'none' }} />
        </Stack>
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  failed: { alignItems: 'center', flex: 1, gap: space[20], justifyContent: 'center', padding: space[24] },
});
