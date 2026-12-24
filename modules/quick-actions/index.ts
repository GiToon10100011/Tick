import { type NativeModule, requireNativeModule } from 'expo';

declare class QuickActionsModule extends NativeModule<{ onAction: () => void }> {
  /** 아직 열지 않은 동작의 이름을 꺼낸다. 한 번 꺼내면 비워진다. */
  take(): Promise<string | null>;
}

/** 홈 화면 아이콘을 길게 눌러 고른 동작. 항목은 `app.json`의 `UIApplicationShortcutItems`에 있다. */
export const quickActions = requireNativeModule<QuickActionsModule>('TickQuickActions');
