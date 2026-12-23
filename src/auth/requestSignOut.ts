import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { confirm } from '@/ui/confirm';

import { useAuth } from './authStore';

/** 서버에 보내지 못한 변경이 있으면 먼저 물어본다. 실패하면 화면에 보여 줄 메시지로 throw한다. */
export async function requestSignOut(): Promise<void> {
  const pending = useData.getState().ops.length;
  if (pending > 0) {
    const agreed = await confirm({
      title: '로그아웃할까요?',
      message: `아직 동기화하지 못한 변경 ${pending}개가 있어요. 이 기기에 보관되며 다시 로그인하면 이어서 동기화합니다.`,
      confirmLabel: '로그아웃',
    });
    if (!agreed) return;
  }
  const { userId, signOut } = useAuth.getState();
  await signOut();
  if (userId) {
    useUi.getState().leaveAccount();
    await useData.getState().forget(userId);
  }
}
