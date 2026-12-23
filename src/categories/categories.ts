import type { Category } from '@/data/types';

const MAX_NAME = 30;
// 카테고리가 아닌 자리의 이름이라, 같은 이름을 만들면 서로 구별할 수 없다.
const RESERVED = ['전체', '미분류'];

export function sortCategories(list: Category[]): Category[] {
  return [...list].sort(
    (a, b) =>
      a.position - b.position ||
      Date.parse(a.created_at) - Date.parse(b.created_at) ||
      (a.id < b.id ? -1 : 1),
  );
}

/** 쓸 수 없는 이름이면 이유를, 쓸 수 있으면 null을 돌려준다. */
export function validateName(name: string, others: Category[]): string | null {
  const trimmed = name.trim();
  if (trimmed === '') return '이름을 입력해 주세요';
  // 서버처럼 글자 수로 센다. length는 이모지 하나를 2로 센다.
  if ([...trimmed].length > MAX_NAME) return `${MAX_NAME}자까지 쓸 수 있어요`;
  if (RESERVED.includes(trimmed)) return '쓸 수 없는 이름이에요';
  if (others.some((other) => other.name.trim() === trimmed)) return '이미 있는 카테고리예요';
  return null;
}

/** 한 칸 옮긴 뒤 0부터 다시 매기고, position이 바뀐 것만 돌려준다. */
export function moveCategory(
  list: Category[],
  id: string,
  dir: -1 | 1,
): { id: string; position: number }[] {
  const order = sortCategories(list);
  const from = order.findIndex((category) => category.id === id);
  const to = from + dir;
  if (from < 0 || to < 0 || to >= order.length) return [];

  [order[from], order[to]] = [order[to], order[from]];
  return order.flatMap((category, position) =>
    category.position === position ? [] : [{ id: category.id, position }],
  );
}
