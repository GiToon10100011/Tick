import { router } from 'expo-router';
import { useEffect } from 'react';

import { quickActions } from '../../modules/quick-actions';

/** 아이콘을 길게 눌러 고른 `새 할 일`, `새 메모`를 연다. 동작의 이름이 입력창 모드다. */
export function useQuickActions(ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    const open = async () => {
      const mode = await quickActions.take();
      if (mode !== null) router.navigate(`/compose?mode=${mode}`);
    };
    const subscription = quickActions.addListener('onAction', () => void open());
    void open();
    return () => subscription.remove();
  }, [ready]);
}
