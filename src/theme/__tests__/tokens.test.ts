import { dark, light, type } from '../tokens';

/** WCAG 2.x 상대 휘도에 따른 명암비 */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('라이트 색은 design.md와 같다', () => {
  expect(light).toEqual({
    bg: '#fafbfc', surface: '#f2f6fa', hairline: '#e5e8ec', hover: '#efefef',
    title: '#292c3d', body: '#3e4150', secondary: '#686a76', placeholder: '#7d7e7e',
    action: '#67beff', onAction: '#ffffff', focus: '#4288ff',
    scrim: 'rgba(41, 44, 61, 0.32)',
  });
});

test('다크 색은 Obsidian/Midnight에서 파생한다', () => {
  expect(dark).toEqual({
    bg: '#171719', surface: '#1e1e20', hairline: '#2c2d31', hover: '#26272b',
    title: '#fafbfc', body: '#e5e8ec', secondary: '#a3a5ae', placeholder: '#8b8d96',
    action: '#67beff', onAction: '#ffffff', focus: '#4288ff',
    scrim: 'rgba(0, 0, 0, 0.56)',
  });
});

test('굵기 200은 24px 이상에만 쓴다', () => {
  const extraLight = Object.values(type).filter((t) => t.fontFamily === 'Pretendard-ExtraLight');
  expect(extraLight.length).toBeGreaterThan(0);
  for (const t of extraLight) expect(t.fontSize).toBeGreaterThanOrEqual(24);
});

test('본문과 보조 글자의 명암비는 4.5 이상이다', () => {
  for (const p of [light, dark]) {
    for (const k of ['title', 'body', 'secondary'] as const) {
      expect(contrast(p[k], p.bg)).toBeGreaterThanOrEqual(4.5);
    }
  }
});
