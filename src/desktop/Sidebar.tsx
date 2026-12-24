import type { Href } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { sortCategories } from '@/categories/categories';
import { CategoryRow } from '@/categories/CategoryRow';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { OptionRow } from '@/ui/OptionRow';

type Props = { onAdd: () => void; onOpen: (href: Href) => void };

/** 넓은 창의 왼쪽에 늘 보이는 카테고리 목록. */
export function Sidebar({ onAdd, onOpen }: Props) {
  const { colors } = useTheme();
  const view = useUi((s) => s.view);
  const list = useData((s) => s.view.categories);
  const categories = useMemo(() => sortCategories(list), [list]);
  const show = (id: string | null) => useUi.getState().setView(id);

  return (
    <View
      role="navigation"
      aria-label="사이드바"
      style={[styles.bar, { borderRightColor: colors.hairline }]}
    >
      <ScrollView style={styles.list} contentContainerStyle={styles.rows}>
        <OptionRow label="전체" selected={view === null} onPress={() => show(null)} />
        {categories.map((c) => (
          <CategoryRow
            key={c.id}
            quiet
            category={c}
            others={categories.filter((other) => other.id !== c.id)}
            selected={c.id === view}
            onPress={() => show(c.id)}
          />
        ))}
        <OptionRow icon="plus" label="카테고리 추가" onPress={onAdd} />
      </ScrollView>
      <View style={styles.rows}>
        <OptionRow icon="archive" label="아카이브" onPress={() => onOpen('/archive')} />
        <OptionRow icon="settings" label="설정" onPress={() => onOpen('/settings')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderRightWidth: 1, width: 240 },
  list: { flex: 1 },
  rows: { gap: space[4], paddingHorizontal: space[12], paddingVertical: space[24] },
});
