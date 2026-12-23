import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { KeyHint } from '@/ui/KeyHint';

import { modLabel, platform } from './modKey';

const HINTS = [
  { key: '/', label: '모드 전환' },
  { key: 'K', label: '카테고리' },
];

/** 입력창 아래에 보여 주는 단축키 안내. */
export function ShortcutHints() {
  return (
    <View style={styles.row}>
      {HINTS.map(({ key, label }) => (
        <View key={key} style={styles.hint}>
          <KeyHint keys={`${modLabel(platform)} ${key}`} />
          <AppText role="caption" color="secondary">
            {label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[16], paddingHorizontal: space[12], paddingTop: space[12] },
  hint: { alignItems: 'center', flexDirection: 'row', gap: space[8] },
});
