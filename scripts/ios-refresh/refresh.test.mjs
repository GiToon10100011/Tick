// 실행: node --test scripts/ios-refresh/refresh.test.mjs
// Xcode · 기기 · 네트워크 명령을 가짜로 바꿔 refresh.sh의 판단만 확인한다.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'refresh.sh');
const DAY = 86_400_000;
const CERT = Buffer.from('인증서').toString('base64');
const HASH = createHash('sha1').update(Buffer.from(CERT, 'base64')).digest('hex').toUpperCase();
const APP_ID = '5UJ3295WLW.com.tick.tick';
const WIDGET_ID = '5UJ3295WLW.com.tick.tick.TickWidget';

let home, bin, calls, support, profiles;

const inDays = (n) => new Date(Date.now() + n * DAY).toISOString().replace(/\.\d+Z$/, 'Z');
const profile = (id, expiry) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>Entitlements</key><dict><key>application-identifier</key><string>${id}</string></dict>
<key>ExpirationDate</key><date>${expiry}</date><key>DeveloperCertificates</key><array><data>${CERT}</data></array></dict></plist>`;
const put = (path, text) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};
const tool = (name, body) => {
  put(join(bin, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
};
const makeApp = (path, expiry) => {
  put(join(path, 'embedded.mobileprovision'), profile(APP_ID, expiry));
  put(join(path, 'PlugIns/ExpoWidgetsTarget.appex/embedded.mobileprovision'), profile(WIDGET_ID, expiry));
  put(join(path, 'Frameworks/React.framework/React'), '');
};
const run = (args, env = {}) =>
  spawnSync('/bin/zsh', [SCRIPT, ...args], {
    encoding: 'utf8',
    env: { HOME: home, PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, CALLS: calls, NEW_EXPIRY: inDays(7), ...env },
  });
const called = () => (existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean) : []);
const count = (name) => called().filter((line) => line.startsWith(name)).length;
const savedExpiry = (app = 'Tick.app') =>
  execFileSync('plutil', ['-extract', 'ExpirationDate', 'raw', join(support, app, 'embedded.mobileprovision')], { encoding: 'utf8' }).trim();

/** 만료까지 `days`일 남은 앱을 설치해 둔 상태로 만든다. */
const installed = (days) => {
  const app = join(home, 'build/Tick.app');
  makeApp(app, inDays(days));
  const result = run(['save', app, 'UDID-1']);
  assert.equal(result.status, 0, result.stderr);
  rmSync(calls, { force: true });
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'tick-refresh-'));
  bin = join(home, 'bin');
  calls = join(home, 'calls.log');
  support = join(home, 'Library/Application Support/Tick');
  profiles = join(home, 'Library/Developer/Xcode/UserData/Provisioning Profiles');
  put(join(profiles, 'app.mobileprovision'), profile(APP_ID, inDays(2)));
  put(join(profiles, 'widget.mobileprovision'), profile(WIDGET_ID, inDays(2)));
  put(join(profiles, 'other.mobileprovision'), profile('5UJ3295WLW.com.other.app', inDays(2)));
  tool('curl', 'exit ${FAKE_NET:-0}');
  tool('osascript', 'echo notify >> "$CALLS"');
  tool('launchctl', 'echo "launchctl $1" >> "$CALLS"');
  tool('xcrun', 'echo "install $*" >> "$CALLS"; exit ${FAKE_INSTALL:-0}');
  tool('codesign', 'case "$1" in -d) echo "<plist version=\\"1.0\\"><dict/></plist>";; *) for a; do last=$a; done; echo "codesign $2 $(basename "$last")" >> "$CALLS"; exit ${FAKE_CODESIGN:-0};; esac');
  tool('security', `case "$1" in cms) cat "$4";; *) echo '  1) ${HASH} "Apple Development: x"';; esac`);
  put(join(home, 'app.tpl'), profile(APP_ID, '__E__'));
  put(join(home, 'widget.tpl'), profile(WIDGET_ID, '__E__'));
  tool('xcodebuild', `echo sign >> "$CALLS"
[ "\${FAKE_SIGN:-0}" = 0 ] || exit 65
for a; do case $a in SYMROOT=*) out="\${a#SYMROOT=}/Release-iphoneos";; esac; done
mkdir -p "$out/App.app" "$out/Widget.appex"
sed "s/__E__/$NEW_EXPIRY/" "$HOME/app.tpl" > "$out/App.app/embedded.mobileprovision"
sed "s/__E__/$NEW_EXPIRY/" "$HOME/widget.tpl" > "$out/Widget.appex/embedded.mobileprovision"`);
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

test('save는 앱을 보관하고 1시간마다 확인하는 작업을 등록한다', () => {
  const app = join(home, 'build/Tick.app');
  makeApp(app, inDays(7));
  const result = run(['save', app, 'UDID-1']);
  assert.equal(result.status, 0, result.stderr);
  const plist = join(home, 'Library/LaunchAgents/com.tick.refresh.plist');
  const read = (key) => execFileSync('plutil', ['-extract', key, 'raw', plist], { encoding: 'utf8' }).trim();
  assert.equal(read('StartInterval'), '3600');
  assert.equal(read('RunAtLoad'), 'true');
  assert.equal(read('ProgramArguments.1'), join(support, 'refresh.sh'));
  assert.ok(existsSync(join(support, 'refresh.sh')));
  assert.ok(existsSync(join(support, 'Stub/Stub.xcodeproj/project.pbxproj')));
  assert.equal(count('launchctl bootstrap'), 1);
});

test('만료까지 3일이 넘게 남았으면 아무 일도 하지 않는다', () => {
  installed(4);
  assert.equal(run(['run']).status, 0);
  assert.deepEqual(called(), []);
});

test('3일 이하로 남으면 새로 서명해 설치하고, 다른 앱의 서명 파일은 건드리지 않는다', () => {
  installed(2);
  const expiry = inDays(7);
  const result = run(['run'], { NEW_EXPIRY: expiry });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(count('sign'), 1);
  assert.deepEqual(
    called().filter((line) => line.startsWith('codesign')),
    [`codesign ${HASH} React.framework`, `codesign ${HASH} ExpoWidgetsTarget.appex`, `codesign ${HASH} next.app`]
  );
  assert.match(called().find((line) => line.startsWith('install')), /--device UDID-1/);
  assert.equal(savedExpiry(), expiry);
  assert.equal(count('notify'), 0);
  assert.deepEqual(readdirSync(profiles), ['other.mobileprovision']);
});

test('이미 만료된 앱도 다시 설치한다', () => {
  installed(-3);
  run(['run']);
  assert.equal(count('install'), 1);
  assert.ok(savedExpiry() > inDays(6));
});

test('설치가 안 되면 다음 실행에서 서명은 다시 하지 않고 설치만 이어서 한다', () => {
  installed(2);
  run(['run'], { FAKE_INSTALL: '1' });
  assert.equal(count('install'), 1);
  assert.ok(savedExpiry() < inDays(3), '설치 전에는 보관한 앱을 바꾸지 않는다');
  assert.equal(count('notify'), 0, '하루 넘게 남았으면 알리지 않는다');
  run(['run']);
  assert.equal(count('sign'), 1);
  assert.equal(count('install'), 2);
  assert.ok(savedExpiry() > inDays(6));
});

test('하루도 안 남았는데 설치가 안 되면 하루에 한 번만 알린다', () => {
  installed(0.5);
  run(['run'], { FAKE_INSTALL: '1' });
  run(['run'], { FAKE_INSTALL: '1' });
  assert.equal(count('install'), 2);
  assert.equal(count('notify'), 1);
});

test('인터넷이 끊겼으면 알리지 않고 다음 실행을 기다린다', () => {
  installed(2);
  assert.equal(run(['run'], { FAKE_NET: '6' }).status, 0);
  assert.deepEqual(called(), []);
  assert.equal(readdirSync(profiles).length, 3);
});

test('새 서명을 못 받으면 서명 파일을 되돌리고 하루에 한 번만 알린다', () => {
  installed(2);
  run(['run'], { FAKE_SIGN: '1' });
  run(['run'], { FAKE_SIGN: '1' });
  assert.equal(count('sign'), 2);
  assert.equal(count('install'), 0);
  assert.equal(count('notify'), 1);
  assert.equal(readdirSync(profiles).length, 3);
});

test('서명을 붙이다 실패하면 설치하지 않고 다음에 처음부터 다시 한다', () => {
  installed(2);
  run(['run'], { FAKE_CODESIGN: '1' });
  assert.equal(count('install'), 0);
  assert.equal(count('notify'), 1);
  run(['run']);
  assert.equal(count('sign'), 2);
  assert.equal(count('install'), 1);
});

test('새 앱을 save하면 설치하지 못하고 남은 예전 앱은 버린다', () => {
  installed(2);
  run(['run'], { FAKE_INSTALL: '1' });
  assert.ok(existsSync(join(support, 'next.app')));
  installed(7);
  assert.ok(!existsSync(join(support, 'next.app')));
});

test('remove는 등록한 작업과 보관한 앱을 지운다', () => {
  installed(7);
  assert.equal(run(['remove']).status, 0);
  assert.equal(count('launchctl bootout'), 1);
  assert.ok(!existsSync(join(home, 'Library/LaunchAgents/com.tick.refresh.plist')));
  assert.ok(!existsSync(support));
});
