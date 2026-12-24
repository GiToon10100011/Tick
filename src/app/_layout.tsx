import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { type ComponentProps, useEffect, useSyncExternalStore } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useAuth } from '@/auth/authStore';
import { useSession } from '@/auth/useSession';
import { useUi } from '@/compose/uiStore';
import { useQuickActions } from '@/compose/useQuickActions';
import { connect } from '@/data/connect';
import { useShortcuts } from '@/desktop/useShortcuts';
import { registerServiceWorker } from '@/pwa/registerServiceWorker';
import { WindowGate } from '@/pwa/WindowGate';
import { applyTheme } from '@/theme/applyTheme';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { Notice } from '@/ui/Notice';
import { syncWidgets } from '@/widgets/syncWidgets';

SplashScreen.preventAutoHideAsync();
connect();
syncWidgets();
registerServiceWorker();

/** 웹에서는 창들이 저장소를 함께 쓴다. iPhone 앱은 창이 하나뿐이다. */
const locks = Platform.OS === 'web' ? navigator.locks : undefined;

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
  const theme = useUi((s) => s.theme);
  const [loaded, error] = useFonts(fonts);

  useEffect(() => applyTheme(theme), [theme]);

  return (
    <WindowGate locks={locks}>
      {/* 글꼴을 못 받아도 앱은 열려야 한다. 이때는 시스템 글꼴로 보인다. */}
      <App fontsReady={loaded || error !== null} />
    </WindowGate>
  );
}

/** 저장본을 읽고 쓰는 것은 모두 여기서 시작한다. 다른 창이 쓰는 동안에는 붙이지 않는다. */
function App({ fontsReady }: { fontsReady: boolean }) {
  const { colors, scheme } = useTheme();
  const session = useSession();
  const signedIn = useAuth((s) => s.userId !== null);
  const needsLogin = useAuth((s) => s.needsLogin);
  // 저장된 모드를 다 읽은 뒤에 화면을 연다. 먼저 열면 링크가 고른 모드를 저장본이 덮는다.
  const uiReady = useSyncExternalStore(
    useUi.persist.onFinishHydration,
    useUi.persist.hasHydrated,
    useUi.persist.hasHydrated,
  );
  const ready = fontsReady && session.ready && uiReady;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  useShortcuts();
  // 화면이 그려진 뒤라야 이동할 수 있다.
  useQuickActions(ready && !session.failed);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {session.failed ? (
        <Notice message="저장된 내용을 읽지 못했어요" action="다시 시도" onPress={session.retry} />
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
});
