<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/icon-dark.webp">
  <img src="docs/images/icon-light.webp" width="96" alt="Tick 앱 아이콘">
</picture>

# Tick

**할 일과 짧은 메모를 한곳에 적는 앱**

iPhone은 네이티브 앱, Mac과 Windows는 설치형 웹 앱(PWA)

[![릴리스](https://img.shields.io/github/v/release/GiToon10100011/Tick?label=release&color=4288ff&labelColor=292c3d)](https://github.com/GiToon10100011/Tick/releases/latest)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-686a76?logo=expo&logoColor=white&labelColor=292c3d)](https://expo.dev)
[![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-686a76?logo=react&logoColor=white&labelColor=292c3d)](https://reactnative.dev)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-686a76?logo=typescript&logoColor=white&labelColor=292c3d)](https://www.typescriptlang.org)
[![Neon Postgres](https://img.shields.io/badge/Neon-Postgres-686a76?logo=postgresql&logoColor=white&labelColor=292c3d)](https://neon.com)

[기능](#기능) · [단축키](#단축키) · [설치](#설치) · [구조](#구조) · [개발](#개발) · [배포](#배포) · [문제 해결](#문제-해결)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.webp">
  <img src="docs/images/hero-light.webp" width="920" alt="데스크톱과 iPhone에서 같은 목록을 보여 주는 Tick. 할 일과 메모가 한 화면에 함께 있다.">
</picture>

</div>

> [!NOTE]
> 한 사람이 쓰려고 만든 앱이라 새로 가입할 수 없다. 직접 써 보려면 [내 서버로 띄우기](#내-서버로-띄우기)를 따라 서버부터 만든다.

## 기능

### 입력창 하나로 할 일과 메모를 오간다

화면을 옮기지 않고 입력창의 모드만 바꾼다. 데스크톱은 `⌘ /`(Windows는 `Ctrl /`), iPhone은 입력창을 옆으로 밀거나 모드 버튼을 누른다. 쓰던 글은 모드를 바꿔도 그대로 남는다.

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/mode-dark.gif">
  <img src="docs/images/mode-light.gif" width="620" alt="할 일을 하나 추가한 뒤 단축키로 메모 모드로 바꿔 메모를 추가하는 모습">
</picture>
</div>

### 전체에 모으고, 필요하면 카테고리로 나눈다

모든 글은 `전체`에 보인다. 카테고리는 항목마다 하나까지 붙인다. 카테고리가 많아져도 `⌘ K`나 목록 버튼으로 찾고, 같은 자리에서 새로 만들고, 이름을 바꾸고, 지운다.

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/categories-dark.webp">
  <img src="docs/images/categories-light.webp" width="720" alt="카테고리를 찾거나 새로 만들고, 이름을 바꾸거나 지우는 창">
</picture>
</div>

### 위젯에서 바로 끝낸다

iPhone 홈 화면 위젯의 동그라미를 누르면 앱을 열지 않고 완료된다. 한 번 더 누르면 되돌아온다. 다른 기기에는 iPhone에서 Tick을 다음에 열 때 반영된다.

<div align="center">
<img src="docs/images/widget.webp" width="560" alt="남은 할 일 네 개를 보여 주는 iPhone 홈 화면 위젯">
</div>

### 그 밖에

| 기능 | 설명 |
|------|------|
| 오프라인 | 인터넷 없이 쓰고 고친다. 연결되면 자동으로 다른 기기와 맞춘다. |
| 실시간 반영 | 한 기기에서 쓴 글이 열려 있는 다른 기기에 바로 나타난다. |
| 실행 취소 | 완료, 보관, 삭제를 5초 안에 되돌린다. |
| 아카이브 | 완료한 할 일과 보관한 메모가 모인다. |
| 밀어서 삭제 | iPhone에서 줄을 왼쪽으로 끝까지 민다. 손을 놓으면 지워지는 지점에서 살짝 진동한다. |
| 쓰던 글 보관 | 입력하거나 고치던 내용은 앱이 꺼져도 남는다. |
| 빠른 입력 | 앱 아이콘 길게 누르기, 잠금 화면 위젯, 단축어(`tick://compose?mode=memo`)로 바로 쓴다. |
| 라이트 · 다크 | 기기 설정을 따르거나 하나로 고정한다. |

## 단축키

Mac은 `⌘`, Windows는 `Ctrl`을 쓴다.

| 키 | 하는 일 |
|----|---------|
| `⌘ /` | 할 일과 메모 전환 |
| `⌘ K` | 카테고리 찾기 |
| `T` / `M` | 할 일 / 메모 입력창 열기(글을 쓰고 있지 않을 때) |
| `Enter` | 할 일 저장. 메모에서는 줄바꿈 |
| `⌘ Enter` | 메모 저장 |
| `Shift Enter` | 줄바꿈 |
| `Esc` | 입력창에서 나가기, 시트 닫기 |

## 설치

| 기기 | 방법 |
|------|------|
| Mac, Windows | <https://tick-puce.vercel.app>을 열고 브라우저의 앱 설치를 누른다. |
| iPhone | Mac에서 Xcode로 직접 설치한다. App Store에는 없다. |

무료 Apple ID로 설치한 iPhone 앱은 7일 뒤 만료된다. Mac에 작업을 한 번 등록해 두면 만료 전에 알아서 다시 설치한다.

기기별 순서와 위젯 추가 방법은 **[설치 가이드](docs/install-guide.md)** 에 있다.

## 구조

| 부분 | 기술 |
|------|------|
| 앱 | Expo SDK 58, Expo Router, React Native 0.88, React 19, TypeScript strict |
| 상태와 저장 | Zustand, AsyncStorage |
| iPhone 위젯 | expo-widgets |
| 웹 앱 | PWA(Workbox), Vercel |
| 서버 | Neon Functions, Hono, Better Auth |
| 데이터 | Neon Postgres, Neon Realtime |

### 데이터 흐름

화면은 항상 기기에 저장된 내용을 보여 주고 서버를 기다리지 않는다.

```mermaid
flowchart TB
  subgraph device["쓰는 기기"]
    direction LR
    ui["화면"] --> store["기기 저장소"] --> outbox["보낼 변경 목록"]
  end
  subgraph neon["Neon"]
    direction LR
    api["Functions (Hono)"] --> db[("Postgres")] --> rt["Realtime"]
  end
  other["다른 기기"]

  device -- "POST /api/ops" --> neon
  neon -. "바뀌었다는 신호" .-> other
  other -- "GET /api/snapshot" --> neon
```

- **다시 보내도 하나만 생긴다.** 항목 ID를 기기에서 만들고, 서버는 이미 있는 ID의 추가를 무시한다.
- **Realtime은 신호로만 쓴다.** 신호를 받은 기기가 내용을 REST로 다시 읽는다. 숨겨진 창은 구독을 끊는다.
- **나중에 쓴 내용이 남는다.** 사용자가 한 명이라 따로 충돌을 풀지 않는다.
- **웹 앱의 `/api`는 Vercel이 서버로 전달한다.** 주소가 같아야 로그인 쿠키가 유지된다. iPhone 앱은 서버를 바로 부른다.

### API

| 경로 | 하는 일 |
|------|---------|
| `/api/auth/*` | 로그인과 세션(Better Auth) |
| `GET /api/snapshot` | 내 항목과 카테고리 전체 읽기 |
| `POST /api/ops` | 변경 하나 적용 |
| `POST /api/live` | Realtime 구독에 쓸 암호화된 쿼리 받기 |

`/api/auth/*`를 뺀 경로는 로그인이 필요하다. 요청의 `X-Tick-User`가 로그인한 사용자와 다르면 401을 돌려준다.

### 데이터베이스

할 일과 메모는 `todos` 한 테이블에 있고 `kind`로 구분한다. 로그인 테이블은 `auth` 스키마에 따로 둔다.

```mermaid
erDiagram
  USER ||--o{ CATEGORIES : "만든다"
  USER ||--o{ TODOS : "쓴다"
  CATEGORIES |o--o{ TODOS : "분류한다"

  CATEGORIES {
    uuid id PK
    uuid user_id FK
    text name "1~30자"
    int position "표시 순서"
    timestamptz created_at
  }
  TODOS {
    uuid id PK
    uuid user_id FK
    uuid category_id FK "없으면 미분류"
    text text
    text kind "todo 또는 memo"
    boolean is_archived
    timestamptz created_at
    timestamptz done_at
    timestamptz updated_at
  }
```

카테고리를 지워도 그 안의 글은 지워지지 않고 미분류가 된다.

<details>
<summary><b>폴더 구조</b></summary>

```
src/
├── app/            화면(Expo Router)
├── auth/           로그인
├── categories/     카테고리 막대, 목록, 관리
├── compose/        입력창, 모드 규칙, 빠른 동작
├── data/           기기 저장소, 보낼 변경 목록, 동기화, 변경 신호
├── desktop/        단축키, 사이드바
├── list/           목록, 정렬, 밀어서 삭제
├── pwa/            서비스 워커, 창 하나만 쓰기
├── theme/          색, 글자, 간격, 글꼴
├── ui/             공용 부품
└── widgets/        iPhone 위젯
modules/            앱 아이콘 빠른 동작을 받는 네이티브 모듈
server/             API, 로그인 설정, 스키마 적용
└── migrations/     번호를 붙인 SQL 파일
public/             PWA 매니페스트와 아이콘
scripts/            웹 번들 비밀값 검사, iPhone 자동 재설치
docs/               설치 가이드, 디자인, 기획안
neon.ts             Neon Functions와 Realtime 설정
vercel.json         웹 빌드와 /api 전달
```

앱 테스트는 대상 옆 `__tests__/`에, 서버 테스트는 `server/tests/`에 있다. `ios/`는 `expo prebuild`가 만들기 때문에 커밋하지 않는다.

</details>

## 개발

### 준비

- Node.js 22.18 이상(서버와 테스트가 TypeScript 파일을 바로 실행한다)
- iPhone 앱을 만들려면 Mac과 Xcode

```bash
git clone https://github.com/GiToon10100011/Tick.git
cd Tick
npm install
cp .env.example .env.local     # 두 값을 채운다
```

### 환경변수

앱에 들어가는 값은 둘뿐이다.

| `.env.local` | 설명 |
|----|------|
| `EXPO_PUBLIC_API_URL` | API 서버 주소. 끝에 `/api`를 붙이지 않는다. |
| `EXPO_PUBLIC_REALTIME_URL` | Neon Realtime 주소 |

> [!WARNING]
> `EXPO_PUBLIC_`이 붙은 값은 앱 안에 그대로 들어가 누구나 볼 수 있다. 비밀값에는 절대 붙이지 않는다.

<details>
<summary><b>서버 환경변수</b></summary>

시험용은 `.env.neon-dev`, 정식은 `.env.neon-prod`에 둔다. 두 파일 모두 커밋하지 않는다.

| 키 | 설명 |
|----|------|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon Postgres 주소. 뒤의 것은 스키마를 적용할 때 쓴다. |
| `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET` | Realtime 주소와 쿼리 암호화 키 |
| `BETTER_AUTH_SECRET` | 세션 서명 키 |
| `WEB_ORIGIN` | 요청을 허용할 웹 앱 주소 |
| `BETTER_AUTH_URL` | 로그인에 쓰는 주소. 웹 앱이 `/api`를 전달하므로 `WEB_ORIGIN`과 같다. |
| `ALLOW_SIGN_UP` | `true`일 때만 가입을 받는다. |
| `PROXY_SECRET` | Vercel이 전달한 요청인지 확인하는 값. Vercel에도 같은 값을 넣는다. |

</details>

### 실행

```bash
npm run ios     # iOS 시뮬레이터
npm run web     # 웹 개발 서버(localhost:8081)
```

로컬 웹에서 배포된 서버를 부르면 쿠키가 막혀 로그인이 유지되지 않는다. API도 로컬에서 함께 띄운다.

```bash
# 터미널 1: 시험용 데이터베이스에 붙는 로컬 API
BETTER_AUTH_URL=http://localhost:8787 WEB_ORIGIN=http://localhost:8081 PORT=8787 \
  npx neon@latest dev --env .env.neon-dev

# 터미널 2: 웹
EXPO_PUBLIC_API_URL=http://localhost:8787 npm run web
```

`EXPO_PUBLIC_REALTIME_URL`도 시험용 주소여야 변경이 실시간으로 반영된다.

### 명령

| 명령 | 하는 일 |
|------|---------|
| `npm test` | 앱 테스트 |
| `npm run typecheck` | 앱 타입 검사 |
| `node --test server/tests/*.test.ts` | 서버 테스트 |
| `npx tsc --noEmit -p server` | 서버 타입 검사 |
| `node --test scripts/ios-refresh/refresh.test.mjs` | iPhone 자동 재설치 테스트 |
| `npm run build:web` | 웹 빌드, 서비스 워커 생성, 비밀값 검사 |
| `npx expo prebuild -p ios --clean` | 아이콘, 위젯, 네이티브 모듈, Expo 버전을 바꾼 뒤 iOS 프로젝트 다시 만들기 |

## 배포

**서버**: 바뀔 내용을 먼저 확인하고 배포한다. 정식 서버는 `--branch main --env .env.neon-prod`로 바꾼다.

```bash
npx neon@latest config plan --branch dev --env .env.neon-dev
npx neon@latest deploy --branch dev --env .env.neon-dev --no-env-pull --update-existing
```

**데이터베이스**: `server/migrations/`에 번호를 붙인 SQL 파일을 더하고 실행한다. 이미 적용한 파일은 건너뛴다.

```bash
node --env-file=.env.neon-dev server/migrate.ts
```

**웹**

```bash
npx vercel@latest deploy --prod
```

**iPhone**: [설치 가이드의 새 버전 설치](docs/install-guide.md#새-버전-설치)를 따른다.

### 내 서버로 띄우기

<details>
<summary>순서 보기</summary>

<br>

1. [Neon Functions를 지원하는 지역](https://neon.com/docs/compute/functions/overview)에 프로젝트를 만들고 `npx neon@latest link`로 연결한다.
2. 위의 서버 환경변수를 파일에 채운다. 빈 값이 있으면 배포가 시작되지 않는다. 첫 계정을 만들 때까지 `ALLOW_SIGN_UP=true`로 둔다.
3. 아래 값을 내 것으로 바꾼다.

   | 파일 | 바꿀 값 |
   |------|---------|
   | `neon.ts` | `allowedOrigins`의 웹 주소 |
   | `src/data/connect.ts` | `NATIVE_ORIGIN`의 웹 주소 |
      | `app.json` | `bundleIdentifier`(앱과 위젯), `groupIdentifier`, `appleTeamId` |

4. 스키마를 적용하고 서버를 배포한다.
5. `npx neon@latest functions get tickapi`에 나온 `invocation_url`을 `vercel.json`의 `/api` 대상과 `.env.local`의 `EXPO_PUBLIC_API_URL`에 넣는다.
6. Vercel에 `EXPO_PUBLIC_REALTIME_URL`과 `PROXY_SECRET`을 넣고 웹을 배포한다.
7. 가입한 뒤 `ALLOW_SIGN_UP=false`로 바꿔 서버를 다시 배포한다.

</details>

## 문제 해결

| 증상 | 확인할 것 |
|------|-----------|
| iPhone 앱이 열리지 않는다 | 서명이 만료됐다. 자동 재설치를 등록했다면 iPhone을 Mac과 같은 Wi-Fi에 둔다. 기록은 `~/Library/Application Support/Tick/refresh.log`에 있다. |
| iPhone 앱이 며칠 뒤 예전 버전으로 돌아간다 | 새 버전을 설치한 뒤 `refresh.sh save`를 빠뜨렸다. |
| 다른 기기에 바로 나타나지 않는다 | `neon.ts`의 `allowedOrigins`에 웹 주소가 있는지 본다. 빠져 있으면 오류 없이 연결만 안 된다. |
| 로컬 웹에서 로그인이 풀린다 | 배포된 서버를 부르고 있다. [로컬 API](#실행)를 함께 띄운다. |
| `환경변수 …이(가) 없습니다` | `.env.local`을 채우고 개발 서버를 다시 켠다. |
| 웹에 새 버전이 안 보인다 | 새 버전은 뒤에서 내려받아 다음에 열 때 적용된다. Tick을 닫았다가 다시 연다. |

서버 기록은 `npx neon@latest logs query --branch dev --source function --since 1h`로 본다.

## 문서

- [설치 가이드](docs/install-guide.md)
- [디자인 시스템](docs/design.md)
- [구조와 운영 방법](CLAUDE.md)
- [v3 기획안](docs/superpowers/specs/2026-12-22-tick-v3-expo-design.md)
- [v3 변경 기록](changelog/2026-12-24_expo-v3.md)

v3 이전은 Flutter 앱이었다. 마지막 코드는 커밋 [`e6c0587`](https://github.com/GiToon10100011/Tick/tree/e6c0587)에 있다.

글꼴은 [Pretendard](https://github.com/orioncactus/pretendard)를 쓴다([SIL Open Font License](assets/fonts/Pretendard-LICENSE.txt)).
