import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Platform, Pressable, type PressableProps, StyleSheet, View } from 'react-native';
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
import { useFocusRing } from '@/ui/useFocusRing';

const FADE_MS = 200;
const ICON = 20;
const TOUCH = 44;

type Props = {
  item: Item;
  /** 여러 카테고리가 섞여 보일 때만 넘긴다. */
  categoryName?: string;
  onArchive: (item: Item) => void;
  onOpen: (item: Item) => void;
};

export function ItemRow({ item, categoryName, onArchive, onOpen }: Props) {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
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
    setTimeout(() => onArchive(item), FADE_MS);
  }

  return (
    <Animated.View style={[styles.row, fade]}>
      {item.kind === 'todo' && (
        <Checkbox label={`${item.text} 완료`} checked={done} onPress={complete} />
      )}
      <Pressable
        role="button"
        onPress={() => onOpen(item)}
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
        <AppText role="caption" style={styles.date}>
          {formatDate(item.created_at)}
        </AppText>
      </Pressable>
      <View style={[styles.rule, { backgroundColor: colors.hairline }]} />
    </Animated.View>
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
  // 본문 버튼과 겹치는 8px은 체크박스가 받는다.
  checkbox: {
    alignItems: 'center',
    borderRadius: radius.control,
    height: TOUCH,
    justifyContent: 'center',
    marginTop: space[16] + (type.body.lineHeight - TOUCH) / 2,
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
  openTodo: { marginLeft: -space[8], paddingLeft: space[8] },
  content: { flex: 1, gap: space[4] },
  date: { lineHeight: type.body.lineHeight },
  rule: {
    bottom: 0,
    height: 1,
    left: (TOUCH - ICON) / 2,
    position: 'absolute',
    right: (TOUCH - ICON) / 2,
  },
});
