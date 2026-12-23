import { AuthForm } from '@/auth/AuthForm';
import { AuthPage } from '@/auth/AuthPage';
import { useAuth } from '@/auth/authStore';
import { TextLink } from '@/ui/TextLink';

export default function Login() {
  const signIn = useAuth((s) => s.signIn);
  const email = useAuth((s) => s.email);
  const needsLogin = useAuth((s) => s.needsLogin);
  return (
    <AuthPage>
      <AuthForm
        title="Tick에 로그인"
        submitLabel="로그인"
        passwordKind="current"
        initialEmail={email ?? ''}
        onSubmit={signIn}
      >
        {needsLogin ? (
          <TextLink href="/" dismissTo label="목록으로 돌아가기" />
        ) : (
          <TextLink href="/signup" replace label="새로 가입하기" />
        )}
      </AuthForm>
    </AuthPage>
  );
}
