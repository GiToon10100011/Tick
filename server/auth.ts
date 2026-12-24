import { expo } from '@better-auth/expo';
import { compare, hash } from 'bcryptjs';
import { betterAuth } from 'better-auth';
import { PostgresDialect } from 'kysely';

import { CLIENT_IP_HEADER } from './app.ts';
import { pool } from './db.ts';

const DAY = 60 * 60 * 24;

export const auth = betterAuth({
  database: { dialect: new PostgresDialect({ pool }), type: 'postgres', schemaName: 'auth' },
  advanced: {
    // Supabase에서 옮겨 오는 사용자 ID를 그대로 쓴다.
    database: { generateId: 'uuid' },
    // 앞에서부터 처음 나온 값을 쓴다. 웹은 Vercel을 거치므로 첫 헤더로,
    // Function을 바로 부르는 폰 앱은 X-Forwarded-For로 구분한다.
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER, 'x-forwarded-for'] },
  },
  emailAndPassword: {
    enabled: true,
    disableSignUp: process.env.ALLOW_SIGN_UP !== 'true',
    // Supabase 비밀번호가 bcrypt라서, 옮긴 뒤에도 같은 비밀번호로 로그인할 수 있다.
    password: {
      hash: (password) => hash(password, 10),
      verify: ({ hash: stored, password }) => compare(password, stored),
    },
  },
  session: { expiresIn: 90 * DAY },
  // 기본값은 NODE_ENV가 production일 때만 켜진다. 주소가 공개되므로 항상 켠다.
  // 클라이언트가 위조한 X-Forwarded-For는 Neon이 덮어쓴다(dev에서 확인).
  // 문서로 보장된 동작은 아니다. IP를 알 수 없으면 모두가 한 제한을 나눠 쓴다.
  rateLimit: { enabled: true, storage: 'database' },
  trustedOrigins: ['tick://', process.env.WEB_ORIGIN].filter((origin) => origin !== undefined),
  plugins: [expo()],
});
