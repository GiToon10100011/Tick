# Tick

할 일과 짧은 메모를 한곳에 적는 개인용 앱. iPhone은 네이티브 앱, Mac과 Windows는 설치형 웹 앱(PWA)으로 쓴다.

- 입력창 하나에서 할 일과 메모를 오간다. 데스크톱은 `⌘ /`(Windows는 `Ctrl /`), iPhone은 입력창을 옆으로 밀거나 모드 버튼을 누른다.
- 모든 글은 `전체`에 모이고, 필요하면 카테고리로 나눈다.
- 오프라인에서도 쓰고, 연결되면 다른 기기와 맞춘다.
- iPhone 홈 화면 위젯, 잠금 화면 새 메모, 앱 아이콘 빠른 동작을 지원한다.

## 구성

| 부분 | 기술 |
|------|------|
| 앱 | Expo SDK 58, Expo Router, TypeScript, Zustand |
| 서버 | Neon Functions(Hono), Better Auth |
| 데이터 | Neon Postgres, Neon Realtime |
| 웹 배포 | Vercel |

## 개발

```bash
npm install
cp .env.example .env.local   # 두 값을 채운다
npm run web                  # 웹
npm run ios                  # iOS 시뮬레이터
```

확인:

```bash
npm test
npm run typecheck
node --test server/tests/*.test.ts
npx tsc --noEmit -p server
npm run build:web
```

## 문서

- [설치 가이드](docs/install-guide.md)
- [구조와 운영 방법](CLAUDE.md)
- [v3 기획안](docs/superpowers/specs/2026-12-22-tick-v3-expo-design.md)
- [디자인 시스템](docs/design.md)
