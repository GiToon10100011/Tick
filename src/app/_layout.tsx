import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/authStore';
import { useSession } from '@/auth/useSession';
import { connect } from '@/data/connect';
import { fonts } from '@/theme/fonts';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { syncWidgets } from '@/widgets/syncWidgets';

SplashScreen.preventAutoHideAsync();
connect();
syncWidgets();

export default function RootLayout() {
  const { colors } = useTheme();
  const [loaded, error] = useFonts(fonts);
  const session = useSession();
  const signedIn = useAuth((s) => s.userId !== null);
  const needsLogin = useAuth((s) => s.needsLogin);
  // 글꼴을 못 받아도 앱은 열려야 한다. 이때는 시스템 글꼴로 보인다.
  const ready = (loaded || error !== null) && session.ready;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="auto" />
      {session.failed ? (
        <View style={[styles.failed, { backgroundColor: colors.bg }]}>
          <AppText role="subheading">저장된 내용을 읽지 못했어요</AppText>
          <Button variant="primary" label="다시 시도" onPress={session.retry} />
        </View>
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="index" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn || needsLogin}>
            <Stack.Screen name="(auth)/login" />
            <Stack.Screen name="(auth)/signup" />
          </Stack.Protected>
        </Stack>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  failed: { alignItems: 'center', flex: 1, gap: space[20], justifyContent: 'center', padding: space[24] },
});
