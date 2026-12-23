import type { ReactNode } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsWide } from '@/desktop/useIsWide';
import { COLUMN, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type PanelProps = { title: string; onClose: () => void; children: ReactNode };

/** 시트의 안쪽. iOS에서 화면 자체가 모달로 열릴 때는 이것만 쓴다. */
export function SheetPanel({ title, onClose, children }: PanelProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.panel, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <AppText role="subheading" accessibilityRole="header">
          {title}
        </AppText>
        <IconButton icon="x" label="닫기" onPress={onClose} />
      </View>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, space[24]) }]}
      >
        {children}
      </ScrollView>
    </View>
  );
}

type Props = PanelProps & {
  visible: boolean;
  /** 열리는 애니메이션이 끝났을 때. */
  onShow?: () => void;
};

/** iPhone은 아래에서 올라오는 시트, 웹은 넓으면 가운데 카드이고 좁으면 아래에 붙은 카드. */
export function Sheet({ visible, onShow, ...panel }: Props) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const wide = useIsWide();

  if (Platform.OS !== 'web') {
    return (
      <Modal
        visible={visible}
        presentationStyle="pageSheet"
        animationType="slide"
        onShow={onShow}
        onRequestClose={panel.onClose}
      >
        <SheetPanel {...panel} />
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onShow={onShow}
      onRequestClose={panel.onClose}
      aria-label={panel.title}
    >
      <View style={[styles.stage, wide && styles.stageWide]}>
        {/*
          키보드로는 닫기 버튼과 Escape를 쓰므로 바깥 영역은 포커스를 받지 않는다.
          Pressable은 tabIndex가 -1이어도 focus()를 받아, Modal이 여는 순간 이곳에 초점을 준다.
        */}
        <View
          aria-hidden
          onClick={panel.onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <View style={[styles.card, wide && styles.cardWide]}>
          <SheetPanel {...panel} />
        </View>
      </View>
    </Modal>
  );
}

const web = Platform.OS === 'web';

const styles = StyleSheet.create({
  // 웹의 카드는 내용만큼만 커지고, 넘치면 안쪽이 스크롤된다.
  panel: web ? { flexShrink: 1 } : { flex: 1 },
  scroll: web ? { flexGrow: 0 } : { flex: 1 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: space[24],
    paddingRight: space[12],
    paddingVertical: space[12],
  },
  content: { gap: space[24], paddingHorizontal: space[24], paddingTop: space[8] },
  stage: { flex: 1, justifyContent: 'flex-end' },
  stageWide: { alignItems: 'center', justifyContent: 'center', padding: space[24] },
  card: {
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    maxHeight: '90%',
    overflow: 'hidden',
    width: '100%',
  },
  cardWide: { borderRadius: radius.card, maxWidth: COLUMN },
});
