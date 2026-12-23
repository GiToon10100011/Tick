import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from '@/auth/authStore';
import { useUi } from '@/compose/uiStore';

/** 위젯과 단축어가 여는 `tick://compose?mode=memo`. 모드를 맞추고 홈이나 로그인 화면으로 넘긴다. */
export default function Compose() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  useFocusEffect(
    useCallback(() => {
      const ui = useUi.getState();
      if (mode === 'todo' || mode === 'memo') ui.setMode(mode);
      if (useAuth.getState().userId === null) {
        router.replace('/login');
      } else {
        ui.focusComposer();
        router.dismissTo('/');
      }
    }, [mode]),
  );
  return null;
}
