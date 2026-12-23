import { useCallback, useEffect, useRef, useState } from 'react';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';

import { useAuth } from './authStore';

/** 로그인한 사용자의 목록을 열고 닫는다. 루트 레이아웃에서 한 번만 쓴다. */
export function useSession() {
  const userId = useAuth((s) => s.userId);
  const needsLogin = useAuth((s) => s.needsLogin);
  const authReady = useAuth((s) => s.ready);
  const opened = useData((s) => s.userId === userId);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // 한 번 화면을 띄운 뒤에는 목록을 새로 여는 동안에도 화면을 걷지 않는다.
  const [shown, setShown] = useState(false);

  useEffect(() => {
    void useAuth.getState().restore();
  }, []);

  const lastUserId = useRef<string | null>(null);

  // needsLogin이 풀리면 같은 사용자로 다시 열어 멈춘 동기화를 이어 간다.
  useEffect(() => {
    let current = true;
    setFailed(false);
    if (userId === null) {
      useData.getState().close();
      return;
    }
    // 로그인이 풀린 채 다른 계정으로 들어오면 로그아웃을 거치지 않으므로 여기서 앞 계정을 정리한다.
    const left = lastUserId.current;
    lastUserId.current = userId;
    if (left !== null && left !== userId) {
      useUi.getState().leaveAccount();
      void useData.getState().forget(left);
    }
    useData
      .getState()
      .open(userId)
      .catch((error: unknown) => {
        console.warn('저장된 목록을 읽지 못했어요', error);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [userId, needsLogin, attempt]);

  const ready = shown || (authReady && (opened || failed));
  if (ready && !shown) setShown(true);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ready, failed, retry };
}
