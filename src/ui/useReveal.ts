import { useState } from 'react';
import { Platform, type ViewProps } from 'react-native';

type RevealProps = Pick<ViewProps, 'onPointerEnter' | 'onPointerLeave' | 'onFocus' | 'onBlur'>;

/** 웹에서 마우스가 올라오거나 키보드 초점이 안에 있을 때만 보일 것을 정한다. */
export function useReveal(): { revealed: boolean; revealProps: RevealProps } {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  if (Platform.OS !== 'web') return { revealed: false, revealProps: {} };

  return {
    revealed: hovered || focused,
    revealProps: {
      // 손가락으로 누를 때 나타나면 그 자리의 버튼이 바로 눌릴 수 있어 마우스만 받는다.
      onPointerEnter: (e) => setHovered(e.nativeEvent.pointerType === 'mouse'),
      onPointerLeave: () => setHovered(false),
      onFocus: (e) => setFocused((e.target as unknown as HTMLElement).matches(':focus-visible')),
      onBlur: () => setFocused(false),
    },
  };
}
