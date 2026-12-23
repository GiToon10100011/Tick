import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { TextLink } from '@/ui/TextLink';

import { useAuth } from './authStore';

/** 로그인이 풀렸을 때만 목록 위에 보인다. */
export function LoginNotice() {
  const needsLogin = useAuth((s) => s.needsLogin);
  if (!needsLogin) return null;
  return (
    <View style={styles.notice}>
      <AppText role="ui">로그인이 풀렸어요. 다시 로그인하면 이어서 동기화합니다.</AppText>
      <TextLink href="/login" label="로그인" />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: space[6] },
});
