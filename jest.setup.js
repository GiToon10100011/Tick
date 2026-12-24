// 테마가 저장된 설정을 읽으므로 화면을 그리는 테스트는 모두 저장소가 필요하다.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// 테스트에서는 worklets가 웹 구현으로 바뀌는데, 여기에는 UI 런타임이 없어 이 함수를 부르면 throw한다.
// jest는 gesture-handler의 src가 아니라 lib/module을 읽는다.
jest.mock('react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings', () => ({
  installUIRuntimeBindings: () => {},
}));

// expo-router/testing-library는 reanimated를 이 mock으로 바꾸는데, 공유 값에 gesture-handler가 부르는 두 함수가 없다.
jest.mock('react-native-reanimated/mock', () => {
  const mock = jest.requireActual('react-native-reanimated/mock');
  const missing = { addListener: () => {}, removeListener: () => {} };
  const useSharedValue = (initial) =>
    new Proxy(mock.useSharedValue(initial), { get: (value, key) => missing[key] ?? value[key] });
  return { ...mock, useSharedValue };
});
