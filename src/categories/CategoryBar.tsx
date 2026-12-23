import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { space } from '@/theme/tokens';
import { Chip } from '@/ui/Chip';
import { IconButton } from '@/ui/IconButton';

import { sortCategories } from './categories';

/** 보고 있는 카테고리를 고르는 칩 줄. */
export function CategoryBar({ onAdd }: { onAdd: () => void }) {
  const view = useUi((s) => s.view);
  const list = useData((s) => s.view.categories);
  const categories = useMemo(() => sortCategories(list), [list]);
  const show = (id: string | null) => useUi.getState().setView(id);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.bar}
      contentContainerStyle={styles.row}
    >
      <Chip label="전체" selected={view === null} onPress={() => show(null)} />
      {categories.map((c) => (
        <Chip key={c.id} label={c.name} selected={c.id === view} onPress={() => show(c.id)} />
      ))}
      <IconButton icon="plus" label="카테고리 추가" onPress={onAdd} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // 칩이 화면 끝까지 밀려 나가도록 목록의 좌우 여백을 되돌린다. 위아래 여백은 포커스 외곽선 자리다.
  bar: { flexGrow: 0, marginHorizontal: -space[24], marginVertical: -space[4] },
  row: { alignItems: 'center', gap: space[8], paddingHorizontal: space[24], paddingVertical: space[4] },
});
