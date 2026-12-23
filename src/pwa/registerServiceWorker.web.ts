/** 오프라인에서도 열리게 한다. 개발 중에는 저장해 둔 옛 파일이 고친 코드를 가리므로 등록하지 않는다. */
export function registerServiceWorker(): void {
  if (__DEV__ || !('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker
      .register('/sw.js')
      .catch((error) => console.warn('서비스 워커를 등록하지 못했습니다.', error));
  };
  // 첫 화면을 그리는 동안 파일을 두 번 받지 않도록 다 불러온 뒤에 시작한다.
  if (document.readyState === 'complete') register();
  else addEventListener('load', register);
}
