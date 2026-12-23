import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import Settings from '@/app/settings';
import { requestSignOut } from '@/auth/requestSignOut';
import { sortCategories } from '@/categories/categories';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { confirm } from '@/ui/confirm';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('@/auth/authStore', () => ({
  useAuth: (pick: (s: { email: string }) => unknown) => pick({ email: 'me@example.com' }),
}));
jest.mock('@/auth/requestSignOut', () => ({ requestSignOut: jest.fn() }));
jest.mock('@/ui/confirm', () => ({ confirm: jest.fn() }));

const ask = jest.mocked(confirm);
const signOut = jest.mocked(requestSignOut);
const Layout = () => <Stack screenOptions={{ headerShown: false }} />;
const open = () =>
  renderRouter({ _layout: Layout, index: () => null, settings: Settings }, { initialUrl: '/settings' });
const pathname = () => (screen as typeof screen & { getPathname(): string }).getPathname();
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const data = () => useData.getState();
const names = () => sortCategories(data().view.categories).map((c) => c.name);

beforeEach(() => {
  ask.mockReset();
  signOut.mockReset().mockResolvedValue(undefined);
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
  useUi.setState(useUi.getInitialState(), true);
});

test('로그인한 이메일을 보여 주고 뒤로 누르면 홈으로 간다', async () => {
  await open();
  expect(screen.getByText('me@example.com')).toBeOnTheScreen();
  await press('뒤로');
  expect(pathname()).toBe('/');
});

test('테마를 고르면 저장되고 고른 것이 표시된다', async () => {
  await open();
  expect(button('시스템')).toBeSelected();
  await press('다크');
  expect(useUi.getState().theme).toBe('dark');
  expect(button('다크')).toBeSelected();
  expect(button('시스템')).not.toBeSelected();
});

describe('카테고리 관리', () => {
  test('이름을 바꾼다', async () => {
    data().addCategory('서울');
    await open();

    await press('서울 이름 변경');
    await fireEvent.changeText(screen.getByLabelText('카테고리 이름'), ' 서울 올라갔을 때 ');
    await press('저장');

    expect(names()).toEqual(['서울 올라갔을 때']);
    expect(screen.queryByLabelText('카테고리 이름')).toBeNull();
  });

  test('이미 있는 이름으로는 바꿀 수 없고 이유를 알려 준다', async () => {
    data().addCategory('서울');
    data().addCategory('부산');
    await open();

    await press('부산 이름 변경');
    await fireEvent.changeText(screen.getByLabelText('카테고리 이름'), '서울');
    await press('저장');

    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(names()).toEqual(['서울', '부산']);
  });

  test('취소하면 이름이 그대로다', async () => {
    data().addCategory('서울');
    await open();

    await press('서울 이름 변경');
    await fireEvent.changeText(screen.getByLabelText('카테고리 이름'), '부산');
    await press('취소');

    expect(names()).toEqual(['서울']);
    expect(button('서울 이름 변경')).toBeOnTheScreen();
  });

  test('위아래로 옮기고, 끝에서는 더 옮길 수 없다', async () => {
    data().addCategory('서울');
    data().addCategory('부산');
    await open();
    expect(button('서울 위로')).toBeDisabled();
    expect(button('부산 아래로')).toBeDisabled();

    await press('부산 위로');
    expect(names()).toEqual(['부산', '서울']);

    await press('부산 아래로');
    expect(names()).toEqual(['서울', '부산']);
  });

  test('확인한 뒤에만 지우고 안의 항목은 남는다', async () => {
    const seoul = data().addCategory('서울');
    data().addItem({ text: '여권 사진 찾기', kind: 'todo', category_id: seoul.id });
    await open();

    ask.mockResolvedValueOnce(false);
    await press('서울 삭제');
    expect(ask).toHaveBeenCalledWith({
      title: "'서울' 카테고리를 삭제할까요?",
      message: '안의 항목은 전체에 남아요.',
      confirmLabel: '삭제',
    });
    expect(names()).toEqual(['서울']);

    ask.mockResolvedValueOnce(true);
    await press('서울 삭제');
    expect(names()).toEqual([]);
    expect(data().view.items).toHaveLength(1);
  });
});

test('동기화하지 못한 항목이 있을 때만 다시 시도할 수 있다', async () => {
  data().addItem({ text: '여권 사진 찾기', kind: 'todo', category_id: null });
  const retryRejected = jest.fn();
  useData.setState({ retryRejected });
  const { unmount } = await open();
  // 아직 보내는 중인 변경은 실패가 아니다.
  expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  await unmount();

  useData.setState((s) => ({ ops: s.ops.map((op) => ({ ...op, error: 'invalid' })) }));
  await open();
  expect(screen.getByText('동기화하지 못한 변경이 1개 있어요.')).toBeOnTheScreen();
  await press('다시 시도');
  expect(retryRejected).toHaveBeenCalledTimes(1);
});

test('로그아웃하지 못하면 이유를 보여 준다', async () => {
  signOut.mockRejectedValueOnce(new Error('인터넷에 연결한 뒤 다시 시도해 주세요.'));
  await open();
  await press('로그아웃');
  expect(await screen.findByRole('alert')).toHaveTextContent('인터넷에 연결한 뒤 다시 시도해 주세요.');

  await press('로그아웃');
  expect(screen.queryByRole('alert')).toBeNull();
});
