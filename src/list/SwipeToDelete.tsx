import * as Haptics from 'expo-haptics';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';

const ACTION_WIDTH = 96;
/** 손가락보다 줄이 조금 덜 움직인다. */
const FRICTION = 1.5;
/** 줄이 여기를 넘으면 손을 놓았을 때 지운다. */
const ARM_AT = -88;
/** 손가락이 떨려도 진동이 되풀이되지 않게, 되돌리는 지점은 따로 둔다. */
const DISARM_AT = -72;
const COLOR_MS = 120;
const LEAVE_MS = 200;

const vibrate = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

type Props = {
  children: ReactNode;
  /** 손을 놓아 지우기로 정해진 순간 */
  onRelease: () => void;
  /** 줄이 다 접힌 뒤 */
  onDelete: () => void;
};

/** 줄을 왼쪽으로 끝까지 밀었다가 놓으면 지운다. 놓으면 지워지는 지점을 진동과 색으로 알린다. */
export function SwipeToDelete({ children, onRelease, onDelete }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const x = useSharedValue(0);
  const armed = useSharedValue(false);
  const dark = useSharedValue(0);
  const height = useSharedValue(0);
  const left = useSharedValue(1);

  function leave() {
    setLeaving(true);
    onRelease();
    if (reduceMotion) return onDelete();
    left.set(withTiming(0, { duration: LEAVE_MS }));
    // 접히는 동안 화면을 떠나도 지워야 하므로 타이머를 취소하지 않는다.
    setTimeout(onDelete, LEAVE_MS);
  }

  const pan = usePanGesture({
    testID: 'item-swipe',
    enabled: !leaving,
    activeOffsetX: -10,
    failOffsetX: 10,
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      const next = Math.max(-ACTION_WIDTH, Math.min(0, e.translationX / FRICTION));
      x.set(next);
      const over = next <= (armed.get() ? DISARM_AT : ARM_AT);
      if (over === armed.get()) return;
      armed.set(over);
      dark.set(withTiming(over ? 1 : 0, { duration: COLOR_MS }));
      if (over) scheduleOnRN(vibrate);
    },
    onDeactivate: (e) => {
      'worklet';
      if (armed.get() && !e.canceled) {
        scheduleOnRN(leave);
        return;
      }
      armed.set(false);
      dark.set(withTiming(0, { duration: COLOR_MS }));
      x.set(withTiming(0, { duration: LEAVE_MS }));
    },
  });

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const armedFill = useAnimatedStyle(() => ({ opacity: dark.get() }));
  const collapse = useAnimatedStyle(() => ({ height: height.get() * left.get(), opacity: left.get() }));

  return (
    <Animated.View
      onLayout={(e) => {
        if (!leaving) height.set(e.nativeEvent.layout.height);
      }}
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[styles.clip, leaving && collapse]}
    >
      {/* 화면을 읽어 주는 기능에는 본문 버튼의 '삭제' 동작이 있다. */}
      <View aria-hidden style={[styles.action, { backgroundColor: colors.surface }]}>
        <AppText role="ui" color="title">
          삭제
        </AppText>
        <Animated.View style={[styles.armed, { backgroundColor: colors.title }, armedFill]}>
          <AppText role="ui" color="bg">
            삭제
          </AppText>
        </Animated.View>
      </View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ backgroundColor: colors.bg }, slide]}>{children}</Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  action: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    top: 0,
    width: ACTION_WIDTH,
  },
  armed: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
