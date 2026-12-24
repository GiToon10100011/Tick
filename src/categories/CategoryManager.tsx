import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useData } from '@/data/dataStore';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';

import { moveCategory, sortCategories } from './categories';
import { NameEditor } from './NameEditor';
import { removeCategory } from './removeCategory';

/** 카테고리의 이름, 순서를 바꾸고 삭제한다. */
export function CategoryManager() {
  const list = useData((s) => s.view.categories);
  const categories = useMemo(() => sortCategories(list), [list]);
  const [editingId, setEditingId] = useState<string | null>(null);

  function move(id: string, direction: -1 | 1) {
    for (const { id: moved, position } of moveCategory(categories, id, direction)) {
      useData.getState().updateCategory(moved, { position });
    }
  }

  if (categories.length === 0) {
    return (
      <AppText role="body" color="secondary">
        아직 카테고리가 없어요. 홈에서 + 버튼을 눌러 만들 수 있어요.
      </AppText>
    );
  }

  return (
    <View style={styles.list}>
      {categories.map((category, index) =>
        category.id === editingId ? (
          <NameEditor
            key={category.id}
            category={category}
            others={categories.filter((c) => c.id !== category.id)}
            onDone={() => setEditingId(null)}
          />
        ) : (
          <View key={category.id} style={styles.row}>
            <AppText role="body" numberOfLines={2} style={styles.name}>
              {category.name}
            </AppText>
            <IconButton
              icon="chevron-up"
              label={`${category.name} 위로`}
              disabled={index === 0}
              onPress={() => move(category.id, -1)}
            />
            <IconButton
              icon="chevron-down"
              label={`${category.name} 아래로`}
              disabled={index === categories.length - 1}
              onPress={() => move(category.id, 1)}
            />
            <IconButton
              icon="edit-2"
              label={`${category.name} 이름 변경`}
              onPress={() => setEditingId(category.id)}
            />
            <IconButton
              icon="trash-2"
              label={`${category.name} 삭제`}
              onPress={() => void removeCategory(category)}
            />
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[4] },
  // 마지막 아이콘의 오른쪽 끝이 24px에 오도록 버튼의 안쪽 여백만큼 당긴다.
  row: { alignItems: 'center', flexDirection: 'row', marginRight: -space[12], minHeight: 44 },
  name: { flex: 1 },
});
