// 앱과 서버(server/)가 함께 쓰는 타입. 서버는 `import type`으로만 가져온다.

export type Kind = 'todo' | 'memo';

export interface Item {
  id: string;
  user_id: string;
  text: string;
  kind: Kind;
  category_id: string | null;
  is_archived: boolean;
  created_at: string;
  done_at: string | null;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  position: number;
  created_at: string;
}

export interface Snapshot {
  items: Item[];
  categories: Category[];
}

/** 서버로 보낼 변경 하나. `error`는 서버가 거절한 이유이며 기기에만 남는다. */
export type Op = {
  opId: string;
  table: 'todos' | 'categories';
  id: string;
  error?: string;
} & (
  | { type: 'insert'; row: Item | Category }
  | { type: 'patch'; patch: Partial<Item> | Partial<Category> }
  | { type: 'delete' }
);

export type SendResult =
  | { status: 'ok' }
  | { status: 'retry' }
  | { status: 'reject'; message: string };
