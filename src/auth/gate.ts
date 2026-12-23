export type AuthState = { userId: string | null; ready: boolean; needsLogin: boolean };

export type AuthEvent =
  // reachable: 서버가 실제로 답했는지. 오프라인이면 세션이 없어도 풀렸다고 보지 않는다.
  | { type: 'restored'; userId: string | null; reachable: boolean }
  | { type: 'signedIn'; userId: string }
  | { type: 'signedOut' }
  | { type: 'expired' };

// lastUserId가 있으면 로그인이 풀려도 그 사람의 목록을 계속 보여 준다. 비우는 것은 직접 로그아웃할 때뿐이다.
export function reduceAuth(state: AuthState, e: AuthEvent, lastUserId: string | null): AuthState {
  switch (e.type) {
    case 'restored':
      if (e.userId) return { userId: e.userId, ready: true, needsLogin: false };
      return { userId: lastUserId, ready: true, needsLogin: lastUserId !== null && e.reachable };
    case 'signedIn':
      return { userId: e.userId, ready: true, needsLogin: false };
    case 'signedOut':
      return { userId: null, ready: true, needsLogin: false };
    case 'expired': {
      const userId = state.userId ?? lastUserId;
      return { userId, ready: true, needsLogin: userId !== null };
    }
  }
}
