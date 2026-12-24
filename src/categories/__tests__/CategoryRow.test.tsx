import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { useData } from '@/data/dataStore';
import { confirm } from '@/ui/confirm';
import { CategoryRow } from '../CategoryRow';

jest.mock('@/ui/confirm', () => ({ confirm: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));

beforeEach(() => {
  useData.setState({ ...useData.getInitialState(), userId: 'u1' }, true);
});

// 이름 버튼이 줄 전체를 덮고 두 버튼은 그 위에 겹친다. 그래야 줄 전체가 강조된다.
test('이름은 수정과 삭제 버튼이 보일 때만 그 자리를 비워 둔다', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'web');
  const category = useData.getState().addCategory('장보기');
  const row = (quiet: boolean) => (
    <CategoryRow quiet={quiet} category={category} others={[]} selected={false} onPress={() => {}} />
  );
  const { rerender } = await render(row(false));
  const name = () => screen.getByRole('button', { name: '장보기' });
  expect(name()).toHaveStyle({ paddingRight: 12 + 44 * 2 });

  await rerender(row(true));
  expect(name()).toHaveStyle({ paddingRight: 12 });
  await fireEvent(screen.getByText('장보기'), 'pointerEnter', {
    nativeEvent: { pointerType: 'mouse' },
  });
  expect(name()).toHaveStyle({ paddingRight: 12 + 44 * 2 });
  os.restore();
});

test('사이드바의 줄은 마우스를 올렸을 때만 수정과 삭제를 누를 수 있다', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'web');
  const category = useData.getState().addCategory('장보기');
  jest.mocked(confirm).mockResolvedValue(true);
  await render(
    <CategoryRow quiet category={category} others={[]} selected={false} onPress={() => {}} />,
  );
  const remove = () => fireEvent.press(screen.getByRole('button', { name: '장보기 삭제' }));
  const enter = (pointerType: string) =>
    fireEvent(screen.getByText('장보기'), 'pointerEnter', { nativeEvent: { pointerType } });

  // 손가락으로 카테고리를 고를 때 버튼이 갑자기 나타나 눌리면 안 된다.
  await enter('touch');
  await remove();
  expect(confirm).not.toHaveBeenCalled();

  await enter('mouse');
  await remove();
  expect(useData.getState().view.categories).toEqual([]);
  os.restore();
});

// 빠르게 치고 바로 Enter를 누르면, 마지막 글자가 화면에 반영되기 전에 저장이 먼저 올 수 있다.
test('이름을 고치고 바로 Enter를 눌러도 입력칸에 있던 글자로 저장한다', async () => {
  const category = useData.getState().addCategory('장보기');
  await render(<CategoryRow category={category} others={[]} selected={false} onPress={() => {}} />);
  await fireEvent.press(screen.getByRole('button', { name: '장보기 이름 변경' }));

  await fireEvent(screen.getByLabelText('카테고리 이름'), 'submitEditing', {
    nativeEvent: { text: '장보기 목록' },
  });

  expect(useData.getState().view.categories.map((c) => c.name)).toEqual(['장보기 목록']);
});
