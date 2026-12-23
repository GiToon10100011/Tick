import { Alert, Platform } from 'react-native';

type ConfirmOptions = { title: string; message: string; confirmLabel: string };

/** react-native-web의 Alert는 아무 일도 하지 않으므로 웹에서는 브라우저의 확인 창을 쓴다. */
export function confirm({ title, message, confirmLabel }: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}
