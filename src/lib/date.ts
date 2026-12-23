/** 기기 시간대의 날짜. 올해가 아니면 연도를 붙인다. */
export function formatDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const day = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  return date.getFullYear() === now.getFullYear() ? day : `${date.getFullYear()}년 ${day}`;
}
