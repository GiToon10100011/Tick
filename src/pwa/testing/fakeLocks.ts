type Granted = (lock: Lock | null) => unknown;

/** 브라우저의 Web Locks처럼 이름마다 한 곳만 잠금을 갖게 하는 시험용 구현. */
export function fakeLocks(): LockManager {
  const holders = new Map<string, { lose: (reason: Error) => void }>();

  const request = (name: string, options: LockOptions, granted: Granted) =>
    new Promise((resolve, reject) => {
      const holder = holders.get(name);
      if (holder && !options.steal) {
        if (!options.ifAvailable) throw new Error('기다리는 요청은 흉내 내지 않는다');
        Promise.resolve(granted(null)).then(resolve, reject);
        return;
      }

      const mine = { lose: reject };
      holders.set(name, mine);
      holder?.lose(Object.assign(new Error('잠금을 빼앗겼다'), { name: 'AbortError' }));

      const release = () => {
        if (holders.get(name) === mine) holders.delete(name);
      };
      Promise.resolve(granted({ name, mode: 'exclusive' }))
        .finally(release)
        .then(resolve, reject);
    });

  return { request } as unknown as LockManager;
}
