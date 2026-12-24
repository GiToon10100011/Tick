import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { selectActive } from '@/data/selectors';
import type { Item } from '@/data/types';
import { COLUMN, space } from '@/theme/tokens';

import { archiveWithUndo } from './archiveWithUndo';
import { deleteWithUndo } from './deleteWithUndo';
import { EmptyState } from './EmptyState';
import { ItemRow } from './ItemRow';

type Props = {
  header: ReactNode;
  /** 방금 추가한 항목. 목록에 나타나면 그 자리로 한 번 스크롤한다. */
  addedId: string | null;
};

function open(item: Item) {
  router.navigate(`/item/${item.id}`);
}

export function ItemList({ header, addedId }: Props) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const data = useData((s) => s.view);
  const view = useUi((s) => s.view);
  const filter = useUi((s) => s.filter);
  const sort = useUi((s) => s.sortActive);
  const [refreshing, setRefreshing] = useState(false);
  const list = useRef<FlatList<Item>>(null);
  const scrolledTo = useRef<string | null>(null);

  const items = useMemo(() => selectActive(data, { view, filter, sort }), [data, view, filter, sort]);
  // 카테고리 안에서는 모두 같은 이름이므로 전체 보기에서만 붙인다.
  const names = useMemo(
    () => new Map(view === null ? data.categories.map((c) => [c.id, c.name]) : []),
    [data.categories, view],
  );

  useEffect(() => {
    if (addedId === null || addedId === scrolledTo.current) return;
    const index = items.findIndex((item) => item.id === addedId);
    if (index === -1) return;
    scrolledTo.current = addedId;
    list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: !reducedMotion });
  }, [items, addedId, reducedMotion]);

  async function refresh() {
    setRefreshing(true);
    try {
      await useData.getState().syncNow();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <FlatList
      ref={list}
      testID="item-list"
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <ItemRow
          item={item}
          categoryName={item.category_id === null ? undefined : names.get(item.category_id)}
          onArchive={archiveWithUndo}
          onDelete={deleteWithUndo}
          onOpen={open}
        />
      )}
      ListHeaderComponent={<View style={[styles.header, { paddingTop: insets.top + space[24] }]}>{header}</View>}
      ListEmptyComponent={<EmptyState filter={filter} />}
      refreshing={refreshing}
      onRefresh={() => void refresh()}
      // 아직 그리지 않은 행이면 어림한 자리로 먼저 옮기고, 그려진 뒤 다시 맞춘다.
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        const item = items[index];
        list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
        setTimeout(() => list.current?.scrollToItem({ item, viewPosition: 0.5, animated: false }), 50);
      }}
      keyboardShouldPersistTaps="handled"
      style={styles.list}
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  header: { gap: space[16], paddingHorizontal: space[24] },
  content: { alignSelf: 'center', maxWidth: COLUMN, paddingBottom: space[24], width: '100%' },
});
