import { Platform } from 'react-native';

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`환경변수 ${name}이(가) 없습니다. .env.example을 참고하세요.`);
  return value;
}

// Expo는 `process.env.EXPO_PUBLIC_…`이라고 그대로 적힌 곳만 값으로 바꿔 넣는다. 이름을 변수로 만들면 안 된다.

/** API 서버 주소. `/api`는 붙이지 않는다. */
export function apiUrl(): string {
  // 배포한 웹은 같은 주소의 /api가 서버로 이어진다. 주소가 같아야 로그인 쿠키가 전달된다.
  if (Platform.OS === 'web' && !__DEV__) return window.location.origin;
  return required('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL).replace(/\/+$/, '');
}

export function realtimeUrl(): string {
  return required('EXPO_PUBLIC_REALTIME_URL', process.env.EXPO_PUBLIC_REALTIME_URL);
}
