export const isMac = (platform: string) => /^(Mac|iPhone|iPad)/.test(platform);

/** 단축키에 함께 누르는 키의 이름. */
export const modLabel = (platform: string) => (isMac(platform) ? '⌘' : 'Ctrl');

/** 웹에서만 값이 있다. */
export const platform: string = globalThis.navigator?.platform ?? '';
