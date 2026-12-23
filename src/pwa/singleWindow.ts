const NAME = 'tick-window';

/**
 * 이 창이 Tick을 쓰는 하나뿐인 창이 되면 true, 다른 창이 쓰고 있으면 false.
 * 창이 닫힐 때까지 갖고 있고, 다른 창이 가져가면 `onLost`를 부른다.
 */
export function claimWindow(
  locks: LockManager,
  onLost: () => void,
  { steal = false }: { steal?: boolean } = {},
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    let owned = false;
    locks
      .request(NAME, steal ? { steal: true } : { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve(false);
          return undefined;
        }
        owned = true;
        resolve(true);
        return new Promise<never>(() => {});
      })
      .catch((error: unknown) => (owned ? onLost() : reject(error)));
  });
}
