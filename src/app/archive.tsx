import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { selectArchived } from '@/data/selectors';
import type { Item } from '@/data/types';
import { formatDate } from '@/lib/date';
import { SortMenu } from '@/list/SortMenu';
import { COLUMN, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { confirm } from '@/ui/confirm';
import { IconButton } from '@/ui/IconButton';
import { Snackbar } from '@/ui/Snackbar';
import { StatusBarCover } from '@/ui/StatusBarCover';

export default function Archive() {
  const insets = useSafeAreaInsets();
  const data = useData((s) => s.view);
  const sort = useUi((s) => s.sortArchive);
  const items = useMemo(() => selectArchived(data, sort), [data, sort]);
  const [sorting, setSorting] = useState(false);
  const asking = useRef(false);

  /** 지웠으면 true. 이미 묻고 있으면 또 묻지 않는다. */
  async function remove(item: Item): Promise<boolean> {
    if (asking.current) return false;
    asking.current = true;
    try {
      const ok = await confirm({
        title: '완전히 삭제할까요?',
        message: '되돌릴 수 없어요.',
        confirmLabel: '삭제',
      });
      if (ok) useData.getState().deleteItem(item.id);
      return ok;
    } finally {
      asking.current = false;
    }
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ArchivedRow item={item} onRemove={remove} />}
        ListHeaderComponent={
          <View style={[styles.header, { paddingTop: insets.top + space[24] }]}>
            <IconButton icon="arrow-left" label="뒤로" onPress={() => router.dismissTo('/')} />
            <AppText role="heading" accessibilityRole="header" style={styles.title}>
              아카이브
            </AppText>
            <IconButton icon="sliders" label="정렬" onPress={() => setSorting(true)} />
          </View>
        }
        ListEmptyComponent={
          <AppText role="body" color="secondary" style={styles.empty}>
            완료한 할 일과 보관한 메모가 여기에 모여요
          </AppText>
        }
        contentContainerStyle={[styles.column, { paddingBottom: Math.max(insets.bottom, space[24]) }]}
        style={styles.list}
      />
      <StatusBarCover />
      <View style={[styles.snackbar, { bottom: Math.max(insets.bottom, space[12]) }]}>
        <Snackbar />
      </View>
      <SortMenu
        visible={sorting}
        title="정렬"
        value={sort}
        onChange={useUi.getState().setSortArchive}
        onClose={() => setSorting(false)}
      />
    </View>
  );
}

function ArchivedRow({ item, onRemove }: { item: Item; onRemove: (item: Item) => Promise<boolean> }) {
  const { colors } = useTheme();
  const swipe = useRef<SwipeableMethods>(null);

  async function removeBySwipe() {
    if (!(await onRemove(item))) swipe.current?.close();
  }

  const row = (
    <View style={[styles.row, { backgroundColor: colors.bg }]}>
      <View
        style={styles.lead}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Feather
          name={item.kind === 'todo' ? 'check-circle' : 'align-left'}
          size={20}
          color={colors.secondary}
        />
      </View>
      <View style={styles.content}>
        <AppText role="body" numberOfLines={2}>
          {item.text}
        </AppText>
        <AppText role="caption">{formatDate(item.done_at ?? item.created_at)}</AppText>
      </View>
      <View style={styles.buttons}>
        <IconButton
          icon="rotate-ccw"
          label={`${item.text} 복구`}
          onPress={() => useData.getState().restoreItem(item.id)}
        />
        <IconButton icon="trash-2" label={`${item.text} 영구 삭제`} onPress={() => void onRemove(item)} />
      </View>
      <View style={[styles.rule, { backgroundColor: colors.hairline }]} />
    </View>
  );

  if (Platform.OS === 'web') return row;

  return (
    <ReanimatedSwipeable
      ref={swipe}
      testID="archive-swipe"
      friction={1.5}
      overshootRight={false}
      renderRightActions={() => (
        <View style={[styles.action, { backgroundColor: colors.surface }]} aria-hidden>
          <AppText role="ui" color="title">
            삭제
          </AppText>
        </View>
      )}
      onSwipeableOpen={() => void removeBySwipe()}
    >
      {row}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { flex: 1 },
  column: { alignSelf: 'center', maxWidth: COLUMN, width: '100%' },
  // 화살표의 왼쪽 끝이 목록과 같은 24px에 오도록 버튼의 안쪽 여백만큼 당긴다.
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space[4],
    paddingBottom: space[16],
    paddingHorizontal: space[12],
  },
  title: { flex: 1 },
  empty: { paddingHorizontal: space[24], paddingVertical: space[24] },
  row: {
    flexDirection: 'row',
    gap: space[12],
    paddingLeft: space[24],
    paddingRight: space[12],
    paddingVertical: space[16],
  },
  lead: { height: type.body.lineHeight, justifyContent: 'center' },
  content: { flex: 1, gap: space[4] },
  buttons: { alignSelf: 'center', flexDirection: 'row' },
  rule: { bottom: 0, height: 1, left: space[24], position: 'absolute', right: space[24] },
  action: { alignItems: 'center', justifyContent: 'center', width: 96 },
  snackbar: {
    left: space[12],
    marginHorizontal: 'auto',
    maxWidth: COLUMN,
    position: 'absolute',
    right: space[12],
  },
});
