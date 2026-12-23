import { Appearance } from 'react-native';

import { applyTheme } from '../applyTheme';
import { applyTheme as applyOnWeb } from '../applyTheme.web';
import { dark, light } from '../tokens';

describe('applyTheme', () => {
  it.each([
    ['system', 'auto'],
    ['light', 'light'],
    ['dark', 'dark'],
  ] as const)('iPhone의 자판과 알림창이 %s를 따르게 한다', (theme, expected) => {
    const set = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    applyTheme(theme);
    expect(set).toHaveBeenCalledWith(expected);
    set.mockRestore();
  });

  it.each([
    ['system', 'light dark'],
    ['light', 'light'],
    ['dark', 'dark'],
  ] as const)('브라우저의 스크롤 막대와 입력칸이 %s를 따르게 한다', (theme, expected) => {
    const { style } = inBrowser(() => applyOnWeb(theme));
    expect(style.colorScheme).toBe(expected);
  });

  it.each([
    ['system', [light.bg, dark.bg]],
    ['light', [light.bg, light.bg]],
    ['dark', [dark.bg, dark.bg]],
  ] as const)('설치한 앱의 제목 표시줄이 %s를 따르게 한다', (theme, expected) => {
    const { metas } = inBrowser(() => applyOnWeb(theme));
    expect(metas.map((meta) => meta.content)).toEqual(expected);
  });
});

/** public/index.html처럼 `theme-color`가 라이트와 다크용으로 하나씩 있는 문서. */
function inBrowser(run: () => void) {
  const style = { colorScheme: '' };
  const metas = [
    { media: '(prefers-color-scheme: light)', content: '' },
    { media: '(prefers-color-scheme: dark)', content: '' },
  ];
  Object.assign(globalThis, {
    document: { documentElement: { style }, querySelectorAll: () => metas },
  });
  run();
  Reflect.deleteProperty(globalThis, 'document');
  return { style, metas };
}
