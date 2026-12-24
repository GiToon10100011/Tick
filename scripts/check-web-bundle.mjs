/**
 * 웹 빌드에 서버 비밀값이 섞이지 않았는지 본다. 찾으면 이름과 파일만 알리고 실패한다.
 *
 *   node scripts/check-web-bundle.mjs [폴더=dist]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const SECRETS = [
  'DATABASE_URL',
  'DATABASE_URL_UNPOOLED',
  'NEON_REALTIME_SECRET',
  'BETTER_AUTH_SECRET',
  'PROXY_SECRET',
  'SUPABASE_DATABASE_PW',
];

const root = join(import.meta.dirname, '..');
const dist = process.argv[2] ?? join(root, 'dist');

/** 접속 주소는 비밀번호만 따로 새어 나갔는지도 본다. */
function needles(key, value) {
  const found = [[key, value]];
  if (URL.canParse(value)) {
    const { password } = new URL(value);
    if (password) found.push([key, password], [key, decodeURIComponent(password)]);
  }
  return found;
}

const envFiles = readdirSync(root).filter((name) => name === '.env' || name.startsWith('.env.'));
const wanted = [['접속 주소', 'postgresql://'], ['접속 주소', 'postgres://']];
for (const file of envFiles) {
  const env = parseEnv(readFileSync(join(root, file), 'utf8'));
  for (const key of SECRETS) if (env[key]) wanted.push(...needles(key, env[key]));
}

const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
if (files.length === 0) throw new Error(`${dist}에 파일이 없습니다.`);

const leaks = new Set();
for (const file of files) {
  const path = join(file.parentPath, file.name);
  const content = readFileSync(path);
  for (const [name, value] of wanted) if (content.includes(value)) leaks.add(`${name}: ${path}`);
}

if (leaks.size > 0) {
  console.error(`웹 빌드에 비밀값이 있습니다. 배포하지 마세요.\n${[...leaks].join('\n')}`);
  process.exit(1);
}
console.log(`파일 ${files.length}개에 비밀값이 없습니다.`);
