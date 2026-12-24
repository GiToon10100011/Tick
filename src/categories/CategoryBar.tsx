import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { space } from '@/theme/tokens';
import { Chip } from '@/ui/Chip';
import { IconButton } from '@/ui/IconButton';

import { sortCategories } from './categories';

/** 보고 있는 카테고리를 고르는 칩 줄. 왼쪽 버튼은 카테고리가 많아져도 늘 같은 자리에 있다. */
export function CategoryBar({ onAdd }: { onAdd: () => void }) {
  const view = useUi((s) => s.view);
  const list = useData((s) => s.view.categories);
  const categories = useMemo(() => sortCategories(list), [list]);
  const show = (id: string | null) => useUi.getState().setView(id);

  return (
    <View style={styles.bar}>
      <IconButton icon="list" label="카테고리 목록" onPress={onAdd} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.chips}
        contentContainerStyle={styles.row}
      >
        <Chip label="전체" selected={view === null} onPress={() => show(null)} />
        {categories.map((c) => (
          <Chip key={c.id} label={c.name} selected={c.id === view} onPress={() => show(c.id)} />
        ))}
        <IconButton icon="plus" label="카테고리 추가" onPress={onAdd} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // 왼쪽은 아이콘이 목록의 글자와 같은 선에 오도록, 오른쪽은 칩이 화면 끝까지 밀려 나가도록 여백을 되돌린다.
  bar: {
    alignItems: 'center',
    flexDirection: 'row',
    marginLeft: -space[12],
    marginRight: -space[24],
    marginVertical: -space[4],
  },
  chips: { flex: 1 },
  // 위아래와 왼쪽 여백은 포커스 외곽선 자리다.
  row: {
    alignItems: 'center',
    gap: space[8],
    paddingLeft: space[4],
    paddingRight: space[24],
    paddingVertical: space[4],
  },
});
