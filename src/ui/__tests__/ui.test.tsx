import { fireEvent, render, screen } from '@testing-library/react-native';

import { light, type } from '@/theme/tokens';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { IconButton } from '../IconButton';

test('AppText는 역할의 글자 모양과 지정한 색을 쓴다', async () => {
  await render(<AppText role="heading" color="secondary">전체</AppText>);
  expect(screen.getByText('전체')).toHaveStyle({ ...type.heading, color: light.secondary });
});

test('Button은 누르면 한 번 실행한다', async () => {
  const onPress = jest.fn();
  await render(<Button label="로그인" variant="primary" onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: '로그인' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('비활성 Button은 실행하지 않고 비활성 상태를 알린다', async () => {
  const onPress = jest.fn();
  await render(<Button label="로그인" variant="primary" onPress={onPress} disabled />);
  const button = screen.getByRole('button', { name: '로그인' });
  await fireEvent.press(button);
  expect(onPress).not.toHaveBeenCalled();
  expect(button).toBeDisabled();
});

test('IconButton은 글자가 없어도 이름으로 찾을 수 있고 터치 영역이 44×44다', async () => {
  const onPress = jest.fn();
  await render(<IconButton icon="plus" label="카테고리 추가" onPress={onPress} />);
  const button = screen.getByRole('button', { name: '카테고리 추가' });
  expect(button).toHaveStyle({ width: 44, height: 44 });
  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test.each(['edit-2', 'trash-2', 'chevron-up', 'chevron-down'] as const)('IconButton은 %s를 1.5 굵기의 선으로 그린다', async (icon) => {
  await render(<IconButton icon={icon} label="버튼" onPress={() => {}} />);
  expect(JSON.stringify(screen.toJSON())).toMatch(/"strokeWidth":"?1\.5\b/);
});

test('Chip은 선택 상태를 접근성 정보로 알린다', async () => {
  await render(
    <>
      <Chip label="전체" selected onPress={() => {}} />
      <Chip label="서울 올라갔을 때" selected={false} onPress={() => {}} />
    </>,
  );
  expect(screen.getByRole('button', { name: '전체' })).toBeSelected();
  expect(screen.getByRole('button', { name: '서울 올라갔을 때' })).not.toBeSelected();
});
