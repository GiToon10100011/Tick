// 테스트에서는 worklets가 웹 구현으로 바뀌는데, 여기에는 UI 런타임이 없어 이 함수를 부르면 throw한다.
// jest는 gesture-handler의 src가 아니라 lib/module을 읽는다.
jest.mock('react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings', () => ({
  installUIRuntimeBindings: () => {},
}));
