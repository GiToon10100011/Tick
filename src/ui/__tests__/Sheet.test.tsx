import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Sheet } from '../Sheet';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

test('열려 있으면 제목과 내용을 보여 주고, 닫기를 누르면 onClose를 부른다', async () => {
  const onClose = jest.fn();
  await render(
    <Sheet visible title="분류" onClose={onClose}>
      <Text>내용</Text>
    </Sheet>,
  );

  expect(screen.getByRole('header', { name: '분류' })).toBeTruthy();
  expect(screen.getByText('내용')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: '닫기' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('아래로 밀거나 Escape로 닫아도 onClose를 부른다', async () => {
  const onClose = jest.fn();
  await render(
    <Sheet visible title="분류" onClose={onClose}>
      <Text>내용</Text>
    </Sheet>,
  );

  await fireEvent(screen.getByText('내용'), 'requestClose');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('닫혀 있으면 아무것도 그리지 않는다', async () => {
  await render(
    <Sheet visible={false} title="분류" onClose={jest.fn()}>
      <Text>내용</Text>
    </Sheet>,
  );

  expect(screen.queryByText('내용')).toBeNull();
});
