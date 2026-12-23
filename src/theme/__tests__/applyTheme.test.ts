import { Appearance } from 'react-native';

import { applyTheme } from '../applyTheme';
import { applyTheme as applyOnWeb } from '../applyTheme.web';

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
    const style = { colorScheme: '' };
    Object.assign(globalThis, { document: { documentElement: { style } } });
    applyOnWeb(theme);
    expect(style.colorScheme).toBe(expected);
    Reflect.deleteProperty(globalThis, 'document');
  });
});
