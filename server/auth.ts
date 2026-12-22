import { expo } from '@better-auth/expo';
import { compare, hash } from 'bcryptjs';
import { betterAuth } from 'better-auth';
import { PostgresDialect } from 'kysely';

import { pool } from './db.ts';

const DAY = 60 * 60 * 24;

export const auth = betterAuth({
  database: { dialect: new PostgresDialect({ pool }), type: 'postgres', schemaName: 'auth' },
  // Supabase에서 옮겨 오는 사용자 ID를 그대로 쓴다.
  advanced: { database: { generateId: 'uuid' } },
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
  rateLimit: { enabled: true, storage: 'database' },
  trustedOrigins: ['tick://', process.env.WEB_ORIGIN].filter((origin) => origin !== undefined),
  plugins: [expo()],
});
