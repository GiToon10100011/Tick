import Svg, { Path } from 'react-native-svg';

/** Feather의 같은 그림. 글꼴 아이콘은 선 굵기를 바꿀 수 없어 따로 그린다. */
const PATHS = {
  'edit-2': 'M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z',
  'trash-2':
    'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6',
  // 설정에서 위 두 아이콘과 한 줄에 놓인다.
  'chevron-up': 'M18 15l-6-6-6 6',
  'chevron-down': 'M6 9l6 6 6-6',
};

type LineIconName = keyof typeof PATHS;

export const isLineIcon = (name: string): name is LineIconName => name in PATHS;

type Props = { name: LineIconName; size: number; color: string };

/** 본문 글자와 굵기를 맞춘 얇은 아이콘. */
export function LineIcon({ name, size, color }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
