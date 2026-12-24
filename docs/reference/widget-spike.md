# 위젯 실험 기록 (expo-widgets)

- 날짜: 2026-12-23
- 구성: Expo SDK 58, `expo-widgets ~58.0.35`, `@expo/ui ~58.2.1`
- 실험용 ID: 앱 `com.tick.tick.dev`, 위젯 `com.tick.tick.dev.TickWidget`, App Group `group.com.tick.tick.dev`
- 확인한 곳: iOS 26.3 시뮬레이터(iPhone 17), Release 빌드. 화면 터치는 XCUITest로 흉내 냈다.

실제 iPhone은 2026-12-24에 확인했다(iPhone 15 Pro Max, 무료 Apple ID, 커밋 `02041d4`의 `TodoWidget`과 `MemoWidget`).

## 확인표

| 항목 | 시뮬레이터 | 실제 iPhone |
|---|---|---|
| 서명 성공 (무료 Apple ID) | 해당 없음 | 됨 |
| 앱에서 보낸 문자열 표시 | 됨 (Small 3개, Medium 5개) | 됨 |
| 앱에서 추가하면 위젯 갱신 | 됨 (남은 수 7 → 8) | 따로 확인하지 않음 |
| 앱 종료 상태에서 탭 → URL 전달 | 됨 (`tick://compose?mode=memo`) | 됨 (홈 위젯의 `+`) |
| 잠금화면 추가 (원형, 직사각형) | 됨 | 됨 (메모 위젯, 어느 모양인지는 적지 않음) |
| 재부팅 후 내용 유지 | 됨 | 됨 |
| 라이트 / 다크 | 됨 | 따로 확인하지 않음 |

시뮬레이터 확인 때는 `compose` 화면이 없어서, 주소가 전달되면 앱에 "Unmatched Route"와 주소가 보이는 것으로 확인했다.
그때 홈 화면 위젯의 주소 전달은 `widgetURL`을 잠시 `tick://compose?mode=memo`로 바꾼 빌드로 확인했다.

## 알게 된 것

- `'widget'` 함수는 본문만 위젯으로 넘어간다. 파일 위쪽의 상수, 다른 모듈, 훅을 쓸 수 없다.
- Medium에는 머리줄을 포함해 여섯 줄까지 여유 있게 들어간다(글자 14, 간격 4). 일곱 줄이면 글이 가장자리까지 밀린다. 남은 수는 머리줄 숫자로 보여 준다.
- 앱을 켜자마자 빈 목록을 보내면 위젯이 잠깐 빈다. 저장된 목록을 연 뒤에만 보낸다.
- `initialLayout`은 프로젝트 루트 기준 상대 경로여야 한다.
- jest에는 네이티브 모듈이 없다. `@/widgets/syncWidgets`를 mock으로 바꾼다.
- Expo 패키지 버전을 올린 뒤에는 `npx expo prebuild -p ios --clean`으로 `ios/`를 다시 만든다. 그러지 않으면 `pod install`이 `ExpoModulesCore` 버전 충돌로 실패한다.
- `simctl openurl`은 확인 창을 띄우므로 위젯 탭을 대신하지 못한다.

`expo-widgets`를 그대로 쓴다. 대안이던 `@bacons/apple-targets`로 `docs/reference/TickWidget.swift`를 이식하는 방법은 필요 없어졌다.
