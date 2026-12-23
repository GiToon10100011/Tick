import { Platform, Pressable, StyleSheet, View } from 'react-native';

import type { Filter } from '@/compose/composeRules';
import { useUi } from '@/compose/uiStore';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { useFocusRing } from '@/ui/useFocusRing';

const KINDS: { filter: Filter; label: string }[] = [
  { filter: 'all', label: '모두' },
  { filter: 'todo', label: '할 일' },
  { filter: 'memo', label: '메모' },
];

export function KindFilter() {
  const current = useUi((s) => s.filter);
  return (
    <View style={styles.row}>
      {KINDS.map(({ filter, label }) => (
        <Tab
          key={filter}
          label={label}
          selected={filter === current}
          onPress={() => useUi.getState().setFilter(filter)}
        />
      ))}
    </View>
  );
}

function Tab({ label, selected, onPress }: { label: string; selected: boolean; onPress(): void }) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
  return (
    <Pressable
      {...focusProps}
      role="button"
      aria-selected={selected}
      // 웹의 버튼에서는 aria-selected 대신 aria-pressed가 눌린 상태를 뜻한다.
      {...(Platform.OS === 'web' ? { 'aria-pressed': selected } : null)}
      onPress={onPress}
      style={[styles.tab, ring]}
    >
      <AppText role="ui" color={selected ? 'title' : 'secondary'}>
        {label}
      </AppText>
      {selected && <View style={[styles.line, { backgroundColor: colors.title }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[20] },
  tab: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.chip },
  line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 },
});
