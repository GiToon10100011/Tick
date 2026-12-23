import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { AuthForm } from '../AuthForm';

const onSubmit = jest.fn();
beforeEach(() => onSubmit.mockReset().mockResolvedValue(undefined));

const email = () => screen.getByLabelText('이메일');
const password = () => screen.getByLabelText('비밀번호');
const button = () => screen.getByRole('button', { name: '로그인' });

async function open(initialEmail?: string) {
  await render(
    <AuthForm
      title="Tick에 로그인"
      submitLabel="로그인"
      passwordKind="current"
      initialEmail={initialEmail}
      onSubmit={onSubmit}
    />,
  );
}
async function fill(address: string, secret: string) {
  await fireEvent.changeText(email(), address);
  await fireEvent.changeText(password(), secret);
}

test('이메일 앞뒤 공백을 빼고 보낸다', async () => {
  await open();
  await fill(' a@example.com ', ' pass word ');

  await fireEvent.press(button());

  expect(onSubmit).toHaveBeenCalledWith('a@example.com', ' pass word ');
});

test('비밀번호 칸에서 Enter를 누르면 보낸다', async () => {
  await open('a@example.com');
  await fireEvent.changeText(password(), 'password1');

  await fireEvent(password(), 'submitEditing');

  expect(onSubmit).toHaveBeenCalledWith('a@example.com', 'password1');
});

test.each([
  ['', 'password1'],
  ['  ', 'password1'],
  ['a@example.com', ''],
])('빈 칸이 있으면 보내지 않고 알려 준다 (%j, %j)', async (address, secret) => {
  await open();
  await fill(address, secret);

  await fireEvent.press(button());

  expect(screen.getByRole('alert')).toHaveTextContent('이메일과 비밀번호를 입력해 주세요');
  expect(onSubmit).not.toHaveBeenCalled();
});

test('실패하면 이유를 보여 주고 쓴 내용을 남긴다', async () => {
  onSubmit.mockRejectedValue(new Error('이메일 또는 비밀번호가 맞지 않아요'));
  await open();
  await fill('a@example.com', 'wrong-one');

  await fireEvent.press(button());

  expect(screen.getByRole('alert')).toHaveTextContent('이메일 또는 비밀번호가 맞지 않아요');
  expect(email().props.value).toBe('a@example.com');
  expect(password().props.value).toBe('wrong-one');
  expect(button()).toBeEnabled();
});

test('보내는 동안에는 두 번 보내지 않는다', async () => {
  let finish!: () => void;
  onSubmit.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
  await open();
  await fill('a@example.com', 'password1');

  await fireEvent.press(button());
  expect(button()).toBeDisabled();
  await fireEvent(password(), 'submitEditing');
  expect(onSubmit).toHaveBeenCalledTimes(1);

  await act(async () => finish());
  expect(button()).toBeEnabled();
});

test('다시 보내면 지난 오류를 지운다', async () => {
  onSubmit.mockRejectedValueOnce(new Error('인터넷 연결을 확인해 주세요'));
  await open();
  await fill('a@example.com', 'password1');
  await fireEvent.press(button());
  expect(screen.getByRole('alert')).toBeOnTheScreen();

  await fireEvent.press(button());

  expect(screen.queryByRole('alert')).toBeNull();
});

test('비밀번호를 가리고, 비밀번호 관리자에 저장된 것과 새 것을 구분해 알린다', async () => {
  await open();
  expect(password().props).toMatchObject({
    secureTextEntry: true,
    autoComplete: 'current-password',
  });
  await screen.unmount();

  await render(
    <AuthForm title="Tick에 가입" submitLabel="가입" passwordKind="new" onSubmit={onSubmit} />,
  );
  expect(password().props.autoComplete).toBe('new-password');
});
