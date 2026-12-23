import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig } from 'react-native-reanimated';

const DURATION = 150;

type Props = { id: string; children: ReactNode; style?: StyleProp<ViewStyle> };

/** `id`가 바뀔 때 이전 내용과 새 내용을 교차 페이드한다. 처음 나타날 때는 움직이지 않는다. */
export function Crossfade({ id, children, style }: Props) {
  return (
    <LayoutAnimationConfig skipEntering skipExiting>
      <Animated.View
        key={id}
        entering={FadeIn.duration(DURATION)}
        exiting={FadeOut.duration(DURATION)}
        style={style}
      >
        {children}
      </Animated.View>
    </LayoutAnimationConfig>
  );
}
