import { useEffect } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { create } from 'zustand';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';
import { useFocusRing } from './useFocusRing';

const SHOW_MS = 3000;

type Action = { label: string; onPress(): void };

type SnackbarState = {
  /** 알림마다 다른 번호. 같은 문구가 이어져도 새 알림으로 읽어 준다. */
  id: number;
  message: string | null;
  action?: Action;
  /** 앞의 알림이 남아 있으면 바꾸고 3초를 다시 센다. */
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

  useEffect(() => {
    // 웹은 아래 aria-live가 읽어 준다.
    if (message !== null && Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(message);
  }, [id, message]);

  if (message === null) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(150)}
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
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: '100%',
    left: space[12],
    right: space[12],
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
