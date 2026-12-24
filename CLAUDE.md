# Tick — CLAUDE.md

> 이 파일은 Claude Code가 프로젝트 컨텍스트를 즉시 파악하기 위한 문서입니다.
> **마지막 업데이트: 2026-12-24**

---

## 프로젝트 개요

| 항목 | 내용 |
|------|------|
| 앱 이름 | **Tick** |
| 설명 | 할 일과 짧은 메모를 한곳에 적는 개인용 앱(사용자 한 명) |
| 플랫폼 | iPhone은 Expo 네이티브 앱, Mac · Windows는 PWA |
| 앱 | Expo SDK 58, Expo Router, TypeScript strict, Zustand + AsyncStorage |
| 서버 | Neon Functions(Hono) + 자체 운영 Better Auth |
| 데이터 | Neon Postgres + Neon Realtime(beta, 변경 신호 전용) |
| 웹 배포 | Vercel 프로젝트 `tick`, <https://tick-puce.vercel.app> |

- 기획안: `docs/superpowers/specs/2026-12-22-tick-v3-expo-design.md`
- 구현 계획: `docs/superpowers/plans/2026-12-22-tick-v3-expo.md`
- 디자인 시스템: `docs/design.md`
- 설치 방법: `docs/install-guide.md`
- 이전 Flutter 앱: git 태그 `flutter-final`

---

## 핵심 컨셉

- 한 화면에 할 일과 메모가 함께 있고, 입력창의 모드로 무엇을 쓸지 정한다.
  - 데스크톱: `⌘ /`(Windows `Ctrl /`)로 전환, 글을 쓰지 않을 때 `T` · `M`, `⌘ K`로 카테고리
  - iPhone: 입력창을 옆으로 밀거나 모드 버튼, 앱 아이콘 빠른 동작, 잠금 화면 위젯, `tick://compose?mode=todo|memo`
- 모든 글은 `전체`에 보이고, 항목마다 카테고리는 하나까지 붙인다.
- 완료한 할 일과 보관한 메모는 아카이브로 간다(삭제 아님). 200ms 페이드아웃, 실행 취소 5초.
- 목록에서 왼쪽으로 밀면(웹은 줄 끝의 휴지통 버튼) 바로 삭제한다. 휴지통은 없고 5초 안에 실행 취소할 수 있다.
- 카테고리는 칩 줄 왼쪽의 `카테고리 목록`(넓은 화면은 사이드바)에서 찾고, 이름을 바꾸고, 지운다. 순서는 설정에서 바꾼다.
- iPhone 홈 화면 위젯에서 동그라미를 누르면 앱을 열지 않고 완료된다. 앱을 다음에 열 때 아카이브로 가고 서버에 반영된다.
- 오프라인에서 쓰고 고칠 수 있다. 연결되면 자동으로 맞춘다.

---

## 파일 구조

```
src/
├── app/            화면(Expo Router): index, archive, settings, item/[id], compose(딥링크), (auth)/
├── auth/           로그인 상태, Better Auth 클라이언트, 로그인 화면 부품
├── categories/     카테고리 막대 · 시트 · 관리
├── compose/        입력창, 모드 규칙, 기기 설정 저장(uiStore), 빠른 동작
├── data/           저장소(dataStore), 보낼 변경 목록(outbox), 동기화(syncEngine), 서버 호출(remote), 변경 신호(live)
├── desktop/        단축키, 사이드바, 넓은 화면 판정
├── list/           목록, 줄, 정렬, 종류 거르기
├── pwa/            서비스 워커 등록, 창 하나만 쓰기(WindowGate)
├── theme/          색 · 글자 · 간격 토큰, 글꼴, 라이트/다크
├── ui/             공용 부품
└── widgets/        iPhone 위젯(expo-widgets)과 위젯에 데이터 보내기
modules/quick-actions/   앱 아이콘 빠른 동작을 받는 로컬 Expo 모듈
server/
├── index.ts        Neon Function 진입점
├── app.ts          경로, CORS, 방문자 IP 확인
├── auth.ts         Better Auth 설정
├── ops.ts          변경 적용(POST /api/ops)
├── live.ts         Realtime 봉인 쿼리(POST /api/live)
├── migrate.ts      스키마 적용
└── migrations/     001_auth.sql, 002_app.sql
public/             PWA 매니페스트, 아이콘, index.html
scripts/check-web-bundle.mjs   웹 번들에 비밀값이 섞였는지 검사
scripts/ios-refresh/           iPhone 앱이 만료되기 전에 다시 설치하는 Mac 작업
neon.ts             Neon Function과 Realtime 설정
vercel.json         웹 빌드, /api 프록시, 캐시 헤더
workbox-config.js   서비스 워커 설정
```

`ios/`는 `expo prebuild`가 만드는 폴더라 커밋하지 않는다. 네이티브 설정은 `app.json`과 `modules/`에서 바꾼다.

---

## 아키텍처

```
화면 → useData(Zustand) → 기기에 즉시 저장 + outbox에 쌓기
                              ↓ 온라인일 때
                    POST /api/ops → Neon Postgres
                              ↓ 변경 신호(Realtime)
                    다른 기기가 GET /api/snapshot으로 다시 읽기
```

- **로컬 우선**: 화면은 항상 기기에 저장된 내용을 보여 준다. 서버 응답을 기다리지 않는다.
- **다시 보내도 안전**: 항목 ID는 기기에서 만든다. 서버는 이미 있는 ID의 추가를 무시하므로 같은 추가를 두 번 보내도 하나만 생긴다.
- **Realtime은 신호 전용**: 내용은 REST로 읽는다. 숨겨진 창은 구독을 끊는다(무료 플랜 사용량 절약).
- **계정 구분**: `/api/snapshot`은 `X-Tick-User`가 로그인한 사용자와 다르면 401을 돌려준다.
- **웹은 `/api`를 Vercel이 대신 전달**한다(쿠키가 같은 사이트에 묶이도록). 네이티브는 함수 주소를 직접 부른다.
- **로그인 횟수 제한**은 접속자 IP마다 건다. Vercel이 붙이는 `PROXY_SECRET`이 맞을 때만 전달된 IP를 믿는다.
- **플랫폼 분리**: `x.ts`(아무 일도 안 함)와 `x.web.ts` 또는 `x.ios.ts`를 짝으로 둔다.

---

## 환경변수

앱에 들어가는 값은 둘뿐이다. **비밀값에는 `EXPO_PUBLIC_` 접두사를 절대 붙이지 않는다**(앱에 공개된다).

| 파일 | 키 | 쓰는 곳 |
|------|----|---------|
| `.env.local` | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_REALTIME_URL` | 앱 빌드와 개발 |
| `.env.neon-dev`, `.env.neon-prod` | `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_ORIGIN`, `ALLOW_SIGN_UP`, `PROXY_SECRET` | 서버 배포와 스키마 적용 |
| Vercel production | `EXPO_PUBLIC_REALTIME_URL`, `PROXY_SECRET` | 웹 빌드와 `/api` 프록시 |

`.env*`는 `.env.example`만 커밋한다. `PROXY_SECRET`은 Vercel과 Neon에 같은 값을 넣는다.

---

## 개발과 확인

```bash
npm run web                          # 웹 개발 서버
npm run ios                          # iOS 시뮬레이터
npx expo prebuild -p ios --clean     # 아이콘 · 위젯 · 네이티브 모듈 · Expo 버전을 바꾼 뒤

npm test                             # 앱 테스트(jest)
npm run typecheck                    # 앱 타입 검사
node --test server/tests/*.test.ts   # 서버 테스트
npx tsc --noEmit -p server           # 서버 타입 검사
npm run build:web                    # 웹 빌드 + 서비스 워커 + 비밀값 검사
npx expo-doctor
```

- 패키지는 `npx expo install`로 설치한다.
- 테스트는 대상 옆 `__tests__/`에 둔다. 화면 테스트는 `src/list/__tests__/`에 두고 `src/app` 안에는 두지 않는다.
- 색 · 글자 · 간격은 `src/theme/tokens.ts`에서만 가져온다(위젯 파일만 예외).
- `.env.local`은 production 서버를 가리킨다. 시험용 서버로 개발할 때는 명령 앞에 dev 주소를 붙인다(`EXPO_PUBLIC_API_URL=… EXPO_PUBLIC_REALTIME_URL=… npm run web`).
- iPhone 새 버전 설치: `npx expo run:ios --device --configuration Release --output build` 뒤에 `scripts/ios-refresh/refresh.sh save build/Tick.app <기기>`. `save`를 빠뜨리면 자동 재설치가 예전 버전을 다시 설치한다.
- 자동 재설치(`scripts/ios-refresh/`): 무료 Apple ID의 7일 만료 전에 launchd 작업 `com.tick.refresh`가 1시간마다 확인해 다시 서명하고 설치한다. 테스트는 `node --test scripts/ios-refresh/refresh.test.mjs`.

---

## Neon 운영

프로젝트 `tick`(`curly-hat-82428202`, `aws-ap-southeast-1`). 브랜치 `main`이 production, `dev`가 시험용이다.
전역 `neon`은 오래됐을 수 있으니 항상 `npx neon@latest`를 쓴다.

**서버 배포** — 먼저 대상 브랜치를 확인하고 배포한다.

```bash
npx neon@latest config plan --branch dev --env .env.neon-dev
npx neon@latest deploy --branch dev --env .env.neon-dev --no-env-pull --update-existing
```

`--no-env-pull`을 빼면 로컬 env 파일을 덮어쓴다. production은 `--branch main --env .env.neon-prod`로 바꾼다.

**스키마 적용** — `server/migrations/`에 번호를 붙인 SQL 파일을 더하고 실행한다. 이미 적용한 파일은 건너뛴다.

```bash
node --env-file=.env.neon-dev server/migrate.ts
```

**로그**

```bash
npx neon@latest logs query --branch dev --source function --since 1h
```

**Better Auth 업데이트** — 버전은 고정돼 있다(`better-auth` 1.7.31). 올릴 때는 새 버전으로 스키마를 만들어 `001_auth.sql`과 비교하고, 차이는 새 마이그레이션 파일로 더한다. dev에 배포해 로그인과 로그아웃을 확인한 뒤 production에 배포한다.

```bash
npx auth@<버전> generate --config server/auth.ts --output <임시 파일>
```

**새 웹 주소를 쓸 때** 함께 바꿀 곳: `neon.ts`의 `allowedOrigins`, `src/data/connect.ts`의 `NATIVE_ORIGIN`, env의 `WEB_ORIGIN`과 `BETTER_AUTH_URL`. Realtime 허용 목록에서 빠진 주소는 오류 없이 `연결 중`에 머문다.

---

## 웹 배포

git 연결 없이 CLI로 배포한다.

```bash
export VERCEL_ORG_ID=team_7SoGXNm0KpirMCSp3zL9DAGD
export VERCEL_PROJECT_ID=prj_QvV52SZA2jPZnwXGOQjyvTsfchcG
npx vercel@latest deploy --prod
```

`vercel.json`의 `/api` 대상은 Neon 함수 주소다. 브랜치를 바꾸면 이 주소와 Vercel의 `EXPO_PUBLIC_REALTIME_URL`을 함께 바꾼다.

---

## 주요 결정사항

| 결정 | 이유 |
|------|------|
| Flutter → Expo | iPhone 앱과 데스크톱 웹 앱을 한 코드로 만들고 위젯도 유지 |
| 데스크톱은 PWA | 따로 빌드하지 않고 Mac과 Windows에 설치 |
| Supabase → Neon | 사용자 결정. 기존 비밀번호 해시와 사용자 ID는 그대로 옮김 |
| 자체 운영 Better Auth | 관리형 Neon Auth는 기존 비밀번호 해시를 옮길 수 없음 |
| 이메일 로그인만, 가입은 차단 | 사용자 한 명. `ALLOW_SIGN_UP=false` |
| 항목당 카테고리 하나 | 분류를 간단하게 유지 |
| 창은 하나만 사용 | 두 창이 같은 저장소를 동시에 고치지 않도록 Web Locks로 막음 |
| 로그아웃은 온라인에서만 | 못 보낸 변경을 잃지 않기 위해 |
| Last Write Wins | 사용자 한 명이라 충돌 해결이 필요 없음 |
| App Store 미등록 | 개인 사용. 직접 설치로 충분 |
| iOS 아이콘은 라이트 · 다크 두 벌 | 앱 테마가 기기 설정을 따르는 것과 맞춤 |

---

## 하지 않기로 한 것

Google/Apple 로그인, Windows 위젯, 전역 단축키, 본문 검색, 메모 서식, 알림, Android 검증

---

## 커밋 컨벤션

```bash
git acp "<타입>: <설명>

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

`git acp` = add + commit + push (사용자 커스텀 alias)
