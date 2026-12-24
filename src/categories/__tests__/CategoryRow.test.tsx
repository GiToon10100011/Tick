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
