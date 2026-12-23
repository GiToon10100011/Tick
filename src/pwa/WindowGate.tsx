import { type ReactNode, useEffect, useState } from 'react';

import { useAuth } from '@/auth/authStore';
import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';
import { Notice } from '@/ui/Notice';

import { claimWindow } from './singleWindow';

type Owner = 'waiting' | 'mine' | 'other';

/** 저장소를 함께 쓰는 창이 여럿일 때 한 창에서만 앱을 연다. `locks`가 없으면 늘 연다. */
export function WindowGate({ locks, children }: { locks?: LockManager; children: ReactNode }) {
  const [owner, setOwner] = useState<Owner>(locks ? 'waiting' : 'mine');

  useEffect(() => {
    if (!locks) return;
    // 잠금을 쓸 수 없는 브라우저에서도 앱은 열려야 한다.
    claim(locks, setOwner).catch(() => setOwner('mine'));
  }, [locks]);

  if (owner === 'waiting') return null;
  if (owner === 'mine' || !locks) return children;
  return (
    <Notice
      message="Tick이 다른 창에서 열려 있어요"
      action="여기서 사용하기"
      onPress={() => void claim(locks, setOwner, { steal: true }).catch(() => {})}
    />
  );
}

async function claim(
  locks: LockManager,
  setOwner: (owner: Owner) => void,
  { steal = false }: { steal?: boolean } = {},
): Promise<void> {
  let lost = false;
  const mine = await claimWindow(
    locks,
    () => {
      lost = true;
      // 새 주인이 저장본을 쓰고 있으므로 이 창은 더 저장하지 않는다.
      useData.getState().close();
      setOwner('other');
    },
    { steal },
  );
  if (steal) {
    // 다른 창에서 로그아웃하거나 테마를 바꿨을 수 있어, 앱을 처음 켠 것처럼 저장본부터 읽는다.
    useAuth.setState(useAuth.getInitialState(), true);
    await useUi.persist.rehydrate();
  }
  if (!lost) setOwner(mine ? 'mine' : 'other');
}
