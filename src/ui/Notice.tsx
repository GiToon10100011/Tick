import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';
import { Button } from './Button';

type Props = { message: string; action: string; onPress: () => void };

/** 목록 대신 화면 전체에 보여주는 안내와, 다음에 할 일 하나. */
export function Notice({ message, action, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <AppText role="subheading" style={styles.message}>
        {message}
      </AppText>
      <Button variant="primary" label={action} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', flex: 1, gap: space[20], justifyContent: 'center', padding: space[24] },
  message: { textAlign: 'center' },
});
