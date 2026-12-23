import { act, renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { useUi } from '@/compose/uiStore';
import { dark, light } from '../tokens';
import { useTheme } from '../useTheme';

const system = (scheme: 'light' | 'dark') =>
  jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);

beforeEach(() => useUi.setState(useUi.getInitialState(), true));
afterEach(() => jest.restoreAllMocks());

describe('useTheme', () => {
  it.each([
    ['light', light],
    ['dark', dark],
  ] as const)('시스템을 따를 때는 기기 설정 %s를 쓴다', async (scheme, colors) => {
    system(scheme);
    const { result } = await renderHook(() => useTheme());
    expect(result.current).toEqual({ colors, scheme });
  });

  it('고른 테마가 기기 설정보다 앞선다', async () => {
    system('light');
    const { result } = await renderHook(() => useTheme());
    await act(() => useUi.getState().setTheme('dark'));
    expect(result.current).toEqual({ colors: dark, scheme: 'dark' });

    system('dark');
    await act(() => useUi.getState().setTheme('light'));
    expect(result.current).toEqual({ colors: light, scheme: 'light' });
  });
});
