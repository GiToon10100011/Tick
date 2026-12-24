import { defineConfig } from '@neon/config/v1';

// 값은 `neon deploy --env <파일>`로 읽는다. 하나라도 비어 있으면 배포가 시작되지 않는다.
const secret = (value: string | undefined) => ({ value, required: true }) as const;

export default defineConfig({
  functions: {
    tickapi: {
      name: 'Tick API',
      source: 'server/index.ts',
      env: {
        BETTER_AUTH_SECRET: secret(process.env.BETTER_AUTH_SECRET),
        BETTER_AUTH_URL: secret(process.env.BETTER_AUTH_URL),
        NEON_REALTIME_SECRET: secret(process.env.NEON_REALTIME_SECRET),
        WEB_ORIGIN: secret(process.env.WEB_ORIGIN),
        PROXY_SECRET: secret(process.env.PROXY_SECRET),
        ALLOW_SIGN_UP: secret(process.env.ALLOW_SIGN_UP),
      },
    },
  },
  preview: { realtime: true },
});
