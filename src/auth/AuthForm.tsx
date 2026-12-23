import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';

type Props = {
  title: string;
  submitLabel: string;
  /** 비밀번호 관리자가 저장된 것을 채울지, 새로 만들어 줄지 정한다. */
  passwordKind: 'current' | 'new';
  passwordHint?: string;
  initialEmail?: string;
  /** 실패하면 화면에 그대로 보여 줄 메시지로 throw한다. */
  onSubmit(email: string, password: string): Promise<void>;
  /** 버튼 아래의 화면 이동 링크 */
  children?: ReactNode;
};

export function AuthForm({
  title,
  submitLabel,
  passwordKind,
  passwordHint,
  initialEmail = '',
  onSubmit,
  children,
}: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (sending) return;
    const address = email.trim();
    if (!address || !password) {
      setError('이메일과 비밀번호를 입력해 주세요');
      return;
    }
    setError(null);
    setSending(true);
    try {
      await onSubmit(address, password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={styles.form}>
      <AppText role="heading" accessibilityRole="header">
        {title}
      </AppText>
      <View style={styles.fields}>
        <TextField
          label="이메일"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="username"
          autoCorrect={false}
          inputMode="email"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordInput.current?.focus()}
        />
        <TextField
          ref={passwordInput}
          label="비밀번호"
          value={password}
          onChangeText={setPassword}
          placeholder={passwordHint}
          autoCapitalize="none"
          autoComplete={passwordKind === 'new' ? 'new-password' : 'current-password'}
          autoCorrect={false}
          secureTextEntry
          returnKeyType="go"
          submitBehavior="submit"
          onSubmitEditing={() => void submit()}
        />
        {error !== null && (
          <AppText role="ui" color="title" accessibilityRole="alert">
            {error}
          </AppText>
        )}
      </View>
      <Button variant="primary" label={submitLabel} onPress={() => void submit()} disabled={sending} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space[24] },
  fields: { gap: space[16] },
});
