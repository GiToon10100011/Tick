import { type ComponentRef, useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { create } from 'zustand';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';
import { useFocusRing } from './useFocusRing';

const SHOW_MS = 5000;

type Action = {
  label: string;
  onPress(): void;
  /** 뜨자마자 버튼으로 초점을 옮긴다. 누른 자리가 화면에서 사라질 때 쓴다. */
  focus?: boolean;
};

type SnackbarState = {
  /** 알림마다 다른 번호. 같은 문구가 이어져도 새 알림으로 읽어 준다. */
  id: number;
  message: string | null;
  action?: Action;
  /** 앞의 알림이 남아 있으면 바꾸고 5초를 다시 센다. */
  show(message: string, action?: Action): void;
  hide(): void;
};

let timer: ReturnType<typeof setTimeout> | undefined;

export const useSnackbar = create<SnackbarState>()((set, get) => ({
  id: 0,
  message: null,
  action: undefined,
  show(message, action) {
    clearTimeout(timer);
    set({ id: get().id + 1, message, action });
    timer = setTimeout(get().hide, SHOW_MS);
  },
  hide() {
    clearTimeout(timer);
    set({ message: null, action: undefined });
  },
}));

/** 부모의 바로 위에 뜬다. 입력창을 감싼 View 안에 둔다. */
export function Snackbar() {
  const { colors } = useTheme();
  const { ring, focusProps } = useFocusRing();
  const { id, message, action, hide } = useSnackbar();

  const button = useRef<ComponentRef<typeof Pressable>>(null);

  useEffect(() => {
    if (message === null) return;
    const target = action?.focus ? button.current : null;
    // 웹은 아래 aria-live가 읽어 준다.
    if (Platform.OS === 'web') {
      target?.focus();
    } else if (target) {
      AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
      AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
    } else {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [id, message, action]);

  return (
    <View style={styles.anchor}>
      {message !== null && (
        <Animated.View
          // 웹은 서서히 나타날 요소를 숨긴 채로 붙여서 그 안의 버튼이 초점을 받지 못한다.
          entering={action?.focus ? undefined : FadeIn.duration(150)}
          exiting={FadeOut.duration(150)}
          aria-live="polite"
          style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
        >
          <AppText role="ui" color="title" style={styles.message}>
            {message}
          </AppText>
          {action && (
            <Pressable
              {...focusProps}
              ref={button}
              role="button"
              aria-label={action.label}
              onPress={() => {
                hide();
                action.onPress();
              }}
              style={[styles.action, ring]}
            >
              <AppText role="ui" color="focus" style={styles.actionLabel}>
                {action.label}
              </AppText>
            </Pressable>
          )}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // 부모의 위쪽 끝에 붙인 높이 0인 받침. 막대에 bottom: '100%'를 쓰면 iOS가 부모의 안쪽 여백을 빼고
  // 계산해서 막대가 입력창 뒤로 내려간다.
  anchor: { position: 'absolute', top: 0, left: space[12], right: space[12] },
  bar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingLeft: space[16],
    borderWidth: 1,
    borderRadius: radius.control,
  },
  message: { flex: 1 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space[16], borderRadius: radius.control },
  actionLabel: { textDecorationLine: 'underline' },
});
