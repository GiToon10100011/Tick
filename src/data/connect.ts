import { createRealtimeClient, type WebSocketFactory } from '@neon/realtime/client';
import { addNetworkStateListener } from 'expo-network';
import { AppState, Platform } from 'react-native';

import { getAuth } from '@/auth/authClient';
import { useAuth } from '@/auth/authStore';
import { apiUrl, realtimeUrl } from '@/lib/env';

import { connectSync } from './dataStore';
import { createLive, type LiveClient } from './live';
import { createFetchSealed, createRemote, type RequestDeps } from './remote';
import { createSyncEngine } from './syncEngine';

/** Realtime은 허용 목록에 있는 origin만 받는다. 브라우저와 달리 네이티브는 origin을 직접 붙여야 한다. */
const NATIVE_ORIGIN = 'https://tick-puce.vercel.app';

/** React Native의 WebSocket만 세 번째 인자로 헤더를 받는다. */
type NativeWebSocket = new (
  url: string,
  protocols: string | string[],
  options: { headers: Record<string, string> },
) => ReturnType<WebSocketFactory>;

const nativeSocket: WebSocketFactory = (url, protocols) =>
  new (WebSocket as unknown as NativeWebSocket)(url, protocols, { headers: { origin: NATIVE_ORIGIN } });

/** 화면이 보이는지를 바로 한 번, 바뀔 때마다 다시 알린다. */
export function watchActive(cb: (active: boolean) => void): () => void {
  const report = (state: typeof AppState.currentState) => cb(state !== 'background');
  report(AppState.currentState);
  const subscription = AppState.addEventListener('change', report);
  return () => subscription.remove();
}

/** 네트워크가 바뀌어 인터넷에 닿을 때마다 알린다. */
export function watchOnline(cb: () => void): () => void {
  const subscription = addNetworkStateListener(({ isInternetReachable, isConnected }) => {
    if (isInternetReachable ?? isConnected) cb();
  });
  return () => subscription.remove();
}

export function openRealtime(): LiveClient {
  const url = realtimeUrl();
  return createRealtimeClient(Platform.OS === 'web' ? { url } : { url, webSocketFactory: nativeSocket });
}

/** 데이터 스토어를 서버에 잇는다. 앱을 시작할 때 한 번 부른다. */
export function connect(): void {
  connectSync((userId, store) => {
    const auth = getAuth();
    const onUnauthorized = () => void useAuth.getState().recheck();
    const request: RequestDeps = {
      baseUrl: apiUrl(),
      userId,
      authHeaders: auth.headers,
      credentials: auth.credentials,
      // 브라우저의 fetch는 다른 객체의 메서드로 부르면 실패한다
      fetch: (input, init) => fetch(input, init),
    };
    const subscribe = createLive({
      fetchSealed: createFetchSealed(request),
      createClient: openRealtime,
      onUnauthorized,
    });
    return createSyncEngine({
      remote: createRemote({ ...request, onUnauthorized, subscribe }),
      ...store,
      watchActive,
      watchOnline,
    });
  });
}
