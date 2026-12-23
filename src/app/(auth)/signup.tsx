import { AuthForm } from '@/auth/AuthForm';
import { AuthPage } from '@/auth/AuthPage';
import { useAuth } from '@/auth/authStore';
import { TextLink } from '@/ui/TextLink';

export default function Signup() {
  const signUp = useAuth((s) => s.signUp);
  return (
    <AuthPage>
      <AuthForm
        title="Tick에 가입"
        submitLabel="가입"
        passwordKind="new"
        passwordHint="8자 이상"
        onSubmit={signUp}
      >
        <TextLink href="/login" replace label="로그인하기" />
      </AuthForm>
    </AuthPage>
  );
}
