import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { type HostInstance, Platform } from 'react-native';

/**
 * 다른 화면에 다녀오면 웹의 키보드 초점을 떠나기 전 자리로 돌려놓는다.
 *
 * 라우터가 떠난 화면에 `inert`를 걸어 초점이 먼저 풀리므로, 그 뒤에 뜨는 Modal은 돌아갈 곳을 알지 못한다.
 * 돌려받은 ref를 화면의 가장 바깥 View에 단다.
 */
export function useReturnFocus() {
  const root = useRef<HostInstance>(null);
  const last = useRef<HTMLElement | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') return;
      if (last.current?.isConnected) last.current.focus({ preventScroll: true });

      const screen = root.current as unknown as HTMLElement | null;
      const remember = (e: FocusEvent) => {
        const target = e.target as HTMLElement;
        if (screen?.contains(target)) last.current = target;
      };
      document.addEventListener('focusin', remember);
      return () => document.removeEventListener('focusin', remember);
    }, []),
  );

  return root;
}
