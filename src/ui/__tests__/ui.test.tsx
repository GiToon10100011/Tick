import { fireEvent, render, screen } from '@testing-library/react-native';
import { DynamicColorIOS } from 'react-native';

import { dark, light, type } from '@/theme/tokens';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { IconButton } from '../IconButton';
import { TextField } from '../TextField';

test('AppText는 역할의 글자 모양과 지정한 색을 쓴다', async () => {
  await render(<AppText role="heading" color="secondary">전체</AppText>);
  expect(screen.getByText('전체')).toHaveStyle({ ...type.heading, color: light.secondary });
});

test('기기 글자를 최대로 키워도 본문은 2배, 큰 제목은 1.5배까지만 커진다', async () => {
  await render(
    <>
      <AppText role="body">우유 사기</AppText>
      <AppText role="heading">전체</AppText>
      <TextField label="이름" />
    </>,
  );
  expect(screen.getByText('우유 사기')).toHaveProp('maxFontSizeMultiplier', 2);
  expect(screen.getByText('전체')).toHaveProp('maxFontSizeMultiplier', 1.5);
  expect(screen.getByLabelText('이름')).toHaveProp('maxFontSizeMultiplier', 2);
});

test('TextField의 글자색은 라이트와 다크 색을 함께 가져 쓰던 글도 화면 모드를 따라 바뀐다', async () => {
  await render(<TextField label="이름" />);
  expect(screen.getByLabelText('이름')).toHaveStyle({
    color: DynamicColorIOS({ light: light.title, dark: dark.title }),
  });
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
