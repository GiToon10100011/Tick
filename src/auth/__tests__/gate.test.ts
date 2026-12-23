import { reduceAuth, type AuthState } from '../gate';

const start: AuthState = { userId: null, ready: false, needsLogin: false };
const signedIn: AuthState = { userId: 'u1', ready: true, needsLogin: false };

test('세션이 살아 있으면 그 사용자로 연다', () => {
  expect(reduceAuth(start, { type: 'restored', userId: 'u1', reachable: true }, null)).toEqual({
    userId: 'u1',
    ready: true,
    needsLogin: false,
  });
});

test('오프라인에서 세션 복원에 실패해도 마지막 사용자를 유지한다', () => {
  expect(reduceAuth(start, { type: 'restored', userId: null, reachable: false }, 'u1')).toEqual({
    userId: 'u1',
    ready: true,
    needsLogin: false,
  });
});

test('서버가 세션 없음을 확인하면 목록은 유지하고 다시 로그인하라고 알린다', () => {
  const kept = { userId: 'u1', ready: true, needsLogin: true };
  expect(reduceAuth(start, { type: 'restored', userId: null, reachable: true }, 'u1')).toEqual(kept);
  expect(reduceAuth(signedIn, { type: 'expired' }, 'u1')).toEqual(kept);
  expect(reduceAuth(kept, { type: 'signedIn', userId: 'u1' }, 'u1')).toEqual(signedIn);
});

test('마지막 사용자를 기록하지 못했어도 만료로 목록을 비우지 않는다', () => {
  expect(reduceAuth(signedIn, { type: 'expired' }, null)).toEqual({
    userId: 'u1',
    ready: true,
    needsLogin: true,
  });
});

test('로그아웃하면 마지막 사용자가 있어도 비운다', () => {
  expect(reduceAuth(signedIn, { type: 'signedOut' }, 'u1')).toEqual({
    userId: null,
    ready: true,
    needsLogin: false,
  });
});

test('기록이 없으면 로그인으로 보낸다', () => {
  const login = { userId: null, ready: true, needsLogin: false };
  expect(reduceAuth(start, { type: 'restored', userId: null, reachable: true }, null)).toEqual(login);
  expect(reduceAuth(start, { type: 'restored', userId: null, reachable: false }, null)).toEqual(login);
  expect(reduceAuth(login, { type: 'expired' }, null)).toEqual(login);
});

test('사용자를 아직 복원하지 못했을 때 만료돼도 마지막 사용자의 목록을 보여 준다', () => {
  expect(reduceAuth(start, { type: 'expired' }, 'u1')).toEqual({
    userId: 'u1',
    ready: true,
    needsLogin: true,
  });
});
