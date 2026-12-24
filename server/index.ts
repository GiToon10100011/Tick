import { createApp } from './app.ts';
import { auth } from './auth.ts';
import { pool } from './db.ts';
import { createSeal } from './live.ts';

export default createApp({
  db: pool,
  getUserId: async (headers) => (await auth.api.getSession({ headers }))?.user.id ?? null,
  authHandler: auth.handler,
  seal: createSeal(env('NEON_REALTIME_SECRET'), env('DATABASE_URL')),
  webOrigin: env('WEB_ORIGIN'),
  proxySecret: env('PROXY_SECRET'),
});

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`환경변수 ${name}이(가) 없습니다.`);
  return value;
}
