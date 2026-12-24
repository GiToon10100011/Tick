import Feather from '@expo/vector-icons/Feather';
import { useRef, useState } from 'react';
import { Platform, Pressable, type PressableProps, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { Item } from '@/data/types';
import { formatDate } from '@/lib/date';
import { radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { useFocusRing } from '@/ui/useFocusRing';
import { useReveal } from '@/ui/useReveal';

const FADE_MS = 200;
const ICON = 20;
const TOUCH = 44;
/** 줄 위에 겹쳐 놓는 버튼의 위치. 아이콘이 본문 첫 줄의 가운데에 온다. */
const ICON_TOP = space[16] + (type.body.lineHeight - TOUCH) / 2;

type Props = {
  item: Item;
  /** 여러 카테고리가 섞여 보일 때만 넘긴다. */
  categoryName?: string;
  onArchive: (item: Item) => void;
  onDelete: (item: Item) => void;
  onOpen: (item: Item) => void;
};

export function ItemRow({ item, categoryName, onArchive, onDelete, onOpen }: Props) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
  const { revealed, revealProps } = useReveal();
  const archiving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reduceMotion = useReducedMotion();
  const [done, setDone] = useState(false);
  const opacity = useSharedValue(1);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  function complete() {
    if (done) return;
    setDone(true);
    if (reduceMotion) {
      onArchive(item);
      return;
    }
    opacity.set(withTiming(0, { duration: FADE_MS }));
    // 사라지는 동안 화면을 떠나도 완료는 저장되어야 하므로 타이머를 취소하지 않는다.
    archiving.current = setTimeout(() => onArchive(item), FADE_MS);
  }

  function remove() {
    clearTimeout(archiving.current);
    onDelete(item);
  }

  const row = (
    <Animated.View {...revealProps} style={[styles.row, fade]}>
      {item.kind === 'todo' && (
        <Checkbox label={`${item.text} 완료`} checked={done} onPress={complete} />
      )}
      <Pressable
        role="button"
        onPress={() => onOpen(item)}
        accessibilityActions={[{ name: 'delete', label: '삭제' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'delete') remove();
        }}
        {...focusProps}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.open,
          item.kind === 'todo' && styles.openTodo,
          (hovered || pressed) && { backgroundColor: colors.hover },
          ring,
        ]}
      >
        {item.kind === 'memo' && (
          <View
            style={styles.lead}
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Feather name="align-left" size={ICON} color={colors.secondary} />
          </View>
        )}
        <View style={styles.content}>
          <AppText
            role="body"
            color="title"
            numberOfLines={item.kind === 'memo' ? 2 : undefined}
          >
            {item.text}
          </AppText>
          {categoryName !== undefined && <AppText role="caption">{categoryName}</AppText>}
        </View>
        <AppText role="caption" style={[styles.date, revealed && styles.hidden]}>
          {formatDate(item.created_at)}
        </AppText>
      </Pressable>
      {Platform.OS === 'web' && (
        // 숨어 있을 때도 Tab으로 닿아야 하므로 지우지 않고 투명하게 둔다.
        <View
          pointerEvents={revealed ? 'auto' : 'none'}
          style={[styles.remove, !revealed && styles.hidden]}
        >
          <IconButton icon="trash-2" label={`${item.text} 삭제`} onPress={remove} />
        </View>
      )}
      <View style={[styles.rule, { backgroundColor: colors.hairline }]} />
    </Animated.View>
  );

  if (Platform.OS === 'web') return row;
  return (
    <ReanimatedSwipeable
      testID="item-swipe"
      friction={1.5}
      overshootRight={false}
      childrenContainerStyle={{ backgroundColor: colors.bg }}
      renderRightActions={() => (
        // 화면을 읽어 주는 기능에는 본문 버튼의 '삭제' 동작이 있다.
        <View aria-hidden style={[styles.action, { backgroundColor: colors.surface }]}>
          <AppText role="ui" color="title">
            삭제
          </AppText>
        </View>
      )}
      onSwipeableOpen={remove}
    >
      {row}
    </ReanimatedSwipeable>
  );
}

function Checkbox(props: { label: string; checked: boolean; onPress: () => void }) {
  const { label, checked, onPress } = props;
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
  // react-native-web은 버튼이 아니면 스페이스 키를 누름으로 보지 않는다.
  const spaceKey: Pick<PressableProps, 'onKeyDown'> = {
    onKeyDown: (e) => {
      if (e.nativeEvent.key !== ' ') return;
      e.preventDefault();
      onPress();
    },
  };

  return (
    <Pressable
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onPress={onPress}
      // 손가락이 위아래로 조금 빗나가도 편집 화면이 열리지 않게 한다.
      hitSlop={{ top: ICON_TOP, bottom: ICON_TOP }}
      {...focusProps}
      {...(Platform.OS === 'web' && spaceKey)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.checkbox,
        (hovered || pressed) && { backgroundColor: colors.hover },
        ring,
      ]}
    >
      <Feather
        name={checked ? 'check-circle' : 'circle'}
        size={ICON}
        color={checked ? colors.title : colors.secondary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 아이콘의 왼쪽 끝이 제목과 같은 24px에 오도록 누르는 영역만큼 바깥 여백을 줄인다.
  row: { flexDirection: 'row', marginHorizontal: space[24] - (TOUCH - ICON) / 2 },
  lead: {
    alignItems: 'center',
    height: TOUCH,
    justifyContent: 'center',
    marginRight: -(TOUCH - ICON) / 2,
    marginVertical: (type.body.lineHeight - TOUCH) / 2,
    width: TOUCH,
  },
  // 줄 전체를 덮는 본문 버튼 위에 겹쳐, 줄은 통째로 강조되고 체크박스는 따로 강조된다.
  checkbox: {
    alignItems: 'center',
    borderRadius: radius.control,
    height: TOUCH,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    top: ICON_TOP,
    width: TOUCH,
    zIndex: 1,
  },
  open: {
    borderRadius: radius.control,
    flex: 1,
    flexDirection: 'row',
    gap: space[12],
    paddingRight: (TOUCH - ICON) / 2,
    paddingVertical: space[16],
  },
  openTodo: { paddingLeft: TOUCH },
  content: { flex: 1, gap: space[4] },
  date: { lineHeight: type.body.lineHeight },
  hidden: { opacity: 0 },
  // 날짜와 같은 자리에 겹쳐, 나타나도 줄이 움직이지 않는다.
  remove: {
    position: 'absolute',
    right: 0,
    top: ICON_TOP,
  },
  action: { alignItems: 'center', justifyContent: 'center', width: 96 },
  rule: {
    bottom: 0,
    height: 1,
    left: (TOUCH - ICON) / 2,
    position: 'absolute',
    right: (TOUCH - ICON) / 2,
  },
});
