import { formatDate } from '../date';

const now = new Date(2026, 5, 1);

test('올해면 월과 일만 보여 준다', () => {
  expect(formatDate('2026-04-07T03:00:00Z', now)).toBe('4월 7일');
});

test('올해가 아니면 연도도 보여 준다', () => {
  expect(formatDate('2025-04-07T03:00:00Z', now)).toBe('2025년 4월 7일');
});

test('기기 시간대의 날짜를 쓴다', () => {
  // 하루의 양 끝은 UTC로 읽으면 앞뒤 날짜가 된다.
  expect(formatDate(new Date(2026, 3, 7, 0, 5).toISOString(), now)).toBe('4월 7일');
  expect(formatDate(new Date(2026, 3, 7, 23, 55).toISOString(), now)).toBe('4월 7일');
});

test('기준 시각을 주지 않으면 지금을 쓴다', () => {
  const today = new Date();
  expect(formatDate(today.toISOString())).toBe(`${today.getMonth() + 1}월 ${today.getDate()}일`);
});
