import { router, useIsFocused, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoginNotice } from '@/auth/LoginNotice';
import { CategoryBar } from '@/categories/CategoryBar';
import { CategorySheet } from '@/categories/CategorySheet';
import { Composer } from '@/compose/Composer';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { ShortcutHints } from '@/desktop/ShortcutHints';
import { Sidebar } from '@/desktop/Sidebar';
import { useIsWide } from '@/desktop/useIsWide';
import { ItemList } from '@/list/ItemList';
import { KindFilter } from '@/list/KindFilter';
import { SortMenu } from '@/list/SortMenu';
import { COLUMN, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { OptionRow } from '@/ui/OptionRow';
import { Snackbar } from '@/ui/Snackbar';
import { StatusBarCover } from '@/ui/StatusBarCover';
import { useReturnFocus } from '@/ui/useReturnFocus';

export default function Home() {
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const root = useReturnFocus();
  const active = useIsFocused();
  // 쓰는 중인 글도 이 저장소에 있어, 통째로 구독하면 글자마다 화면 전체를 다시 그린다.
  const view = useUi((s) => s.view);
  const composeCategory = useUi((s) => s.composeCategory);
  const sortActive = useUi((s) => s.sortActive);
  const categoriesOpen = useUi((s) => s.categoriesOpen);
  const { setView, setComposeCategory, setSortActive, showCategories } = useUi.getState();
  const userId = useData((s) => s.userId);
  const categories = useData((s) => s.view.categories);
  const categoryName = categories.find((c) => c.id === view)?.name;
  const [addedId, setAddedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'compose' | 'menu' | null>(null);
  const close = () => setSheet(null);
  const findCategory = () => showCategories(true);

  // 보고 있던 카테고리가 다른 기기에서 지워지면 전체로 돌아간다.
  useEffect(() => {
    // 저장된 목록을 읽기 전에는 카테고리가 없는 것처럼 보이므로 기다린다.
    if (userId === null) return;
    useUi.getState().dropMissingCategory(categories.map((c) => c.id));
  }, [userId, categories]);

  function go(href: Href) {
    close();
    router.navigate(href);
  }

  return (
    <View ref={root} style={styles.screen}>
      {/* 너비가 바뀌어도 쓰던 글과 초점이 남도록 입력창은 두 배치에서 같은 자리에 둔다. */}
      {wide && <Sidebar onAdd={findCategory} onOpen={go} />}
      <KeyboardAvoidingView
        behavior="padding"
        // 입력창 아래에 이미 안전 영역만큼 여백이 있으므로 키보드 위로는 8px만 띄운다.
        keyboardVerticalOffset={Math.min(0, space[8] - insets.bottom)}
        style={styles.main}
      >
        <ItemList
          addedId={addedId}
          header={
            <>
              <View style={styles.title}>
                <AppText
                  role={wide ? 'headingLg' : 'heading'}
                  accessibilityRole="header"
                  style={styles.name}
                >
                  {categoryName ?? '전체'}
                </AppText>
                <View style={styles.tools}>
                  {wide && <IconButton icon="search" label="카테고리 찾기" onPress={findCategory} />}
                  <IconButton
                    icon={wide ? 'sliders' : 'more-horizontal'}
                    label={wide ? '정렬' : '더 보기'}
                    onPress={() => setSheet('menu')}
                  />
                </View>
              </View>
              <LoginNotice />
              {!wide && <CategoryBar onAdd={findCategory} />}
              <KindFilter />
            </>
          }
        />
        <StatusBarCover />
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, space[12]) }]}>
          <Snackbar />
          <Composer
            active={active}
            onAdd={(item) => setAddedId(item.id)}
            onPickCategory={() => setSheet('compose')}
          />
          {wide && <ShortcutHints />}
        </View>
      </KeyboardAvoidingView>
      <CategorySheet
        visible={categoriesOpen}
        manage
        allLabel="전체"
        selected={view}
        onSelect={setView}
        onClose={() => showCategories(false)}
      />
      <CategorySheet
        visible={sheet === 'compose'}
        allLabel="미분류"
        selected={composeCategory}
        onSelect={setComposeCategory}
        onClose={close}
      />
      <SortMenu
        visible={sheet === 'menu'}
        title={wide ? '정렬' : '더 보기'}
        value={sortActive}
        onChange={setSortActive}
        onClose={close}
      >
        {!wide && (
          <>
            <OptionRow icon="archive" label="아카이브" onPress={() => go('/archive')} />
            <OptionRow icon="settings" label="설정" onPress={() => go('/settings')} />
          </>
        )}
      </SortMenu>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row' },
  main: { flex: 1 },
  title: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    // 아이콘의 오른쪽 끝이 목록과 같은 24px에 오도록 버튼의 안쪽 여백만큼 당긴다.
    marginRight: -space[12],
  },
  name: { flexShrink: 1 },
  tools: { flexDirection: 'row' },
  composer: {
    alignSelf: 'center',
    maxWidth: COLUMN,
    paddingHorizontal: space[12],
    paddingTop: space[8],
    width: '100%',
  },
});
