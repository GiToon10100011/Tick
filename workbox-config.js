/** 앱 파일 전체를 미리 저장해 오프라인에서도 열리게 한다. 서버 응답은 저장하지 않는다. */
module.exports = {
  globDirectory: 'dist',
  globPatterns: ['**/*'],
  // 기본값은 node_modules를 빼는데, Expo가 글꼴을 assets/node_modules 아래에 둔다.
  globIgnores: ['metadata.json'],
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
  swDest: 'dist/sw.js',
  sourcemap: false,
  navigateFallback: '/index.html',
  navigateFallbackDenylist: [/^\/api\//],
  skipWaiting: true,
  clientsClaim: true,
};
