/**
 * 색, 글자, 간격, 모서리의 유일한 출처. 근거: docs/design.md
 * 화면과 부품에서는 이 값만 쓴다(위젯 파일만 예외).
 */
export type Palette = {
  bg: string;
  surface: string;
  hairline: string;
  hover: string;
  title: string;
  body: string;
  secondary: string;
  placeholder: string;
  action: string;
  onAction: string;
  focus: string;
  /** 카드 뒤에서 화면을 어둡게 덮는 색. */
  scrim: string;
};

export const light: Palette = {
  bg: '#fafbfc',
  surface: '#f2f6fa',
  hairline: '#e5e8ec',
  hover: '#efefef',
  title: '#292c3d',
  body: '#3e4150',
  secondary: '#686a76',
  placeholder: '#7d7e7e',
  action: '#67beff',
  onAction: '#ffffff',
  focus: '#4288ff',
  scrim: 'rgba(41, 44, 61, 0.32)',
};

export const dark: Palette = {
  bg: '#171719',
  surface: '#1e1e20',
  hairline: '#2c2d31',
  hover: '#26272b',
  title: '#fafbfc',
  body: '#e5e8ec',
  secondary: '#a3a5ae',
  placeholder: '#8b8d96',
  action: '#67beff',
  onAction: '#ffffff',
  focus: '#4288ff',
  scrim: 'rgba(0, 0, 0, 0.56)',
};

export const space = {
  4: 4,
  6: 6,
  8: 8,
  10: 10,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
  32: 32,
  40: 40,
  48: 48,
} as const;

export const radius = { card: 16, control: 8, chip: 4, tag: 9999 } as const;

export type TypeRole =
  | 'caption'
  | 'ui'
  | 'body'
  | 'subheading'
  | 'headingSm'
  | 'heading'
  | 'headingLg';

export type TypeStyle = { fontFamily: string; fontSize: number; lineHeight: number };

const EXTRA_LIGHT = 'Pretendard-ExtraLight';
const REGULAR = 'Pretendard-Regular';
const MEDIUM = 'Pretendard-Medium';

const text = (fontFamily: string, fontSize: number, ratio: number): TypeStyle => ({
  fontFamily,
  fontSize,
  lineHeight: Math.round(fontSize * ratio),
});

export const type: Record<TypeRole, TypeStyle> = {
  caption: text(REGULAR, 11, 1.4),
  ui: text(MEDIUM, 14, 1.4),
  body: text(REGULAR, 16, 1.5),
  subheading: text(REGULAR, 20, 1.4),
  headingSm: text(EXTRA_LIGHT, 24, 1.2),
  heading: text(EXTRA_LIGHT, 40, 1.1),
  headingLg: text(EXTRA_LIGHT, 56, 1.1),
};

/** 기기의 글자 크기 설정을 따라 몇 배까지 커질지. 큰 제목은 이미 커서 덜 키운다. */
export const maxScale: Record<TypeRole, number> = {
  caption: 2,
  ui: 2,
  body: 2,
  subheading: 2,
  headingSm: 1.5,
  heading: 1.5,
  headingLg: 1.5,
};

/** 키 힌트 전용 고정폭 글꼴 */
export const monoFont = 'GeistMono_500Medium';

/** 이 너비부터 넓은 화면 배치를 쓴다. */
export const WIDE = 900;

/** 목록과 입력창, 카드의 최대 너비. */
export const COLUMN = 680;
