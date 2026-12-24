import { selectActive, type SortOrder } from '@/data/selectors';
import type { Snapshot } from '@/data/types';

import type { TodoWidgetProps } from './TodoWidget';

/** 위젯에 보낼 할 일. 위젯에서 완료하면 다음 할 일이 올라오므로 보이는 네 줄보다 넉넉히 보내고, 전체 수는 따로 보낸다. */
export function toWidgetProps(s: Snapshot, sort: SortOrder): TodoWidgetProps {
  const left = selectActive(s, { view: null, filter: 'todo', sort });
  return {
    items: left.slice(0, 20).map((i) => {
      const category = s.categories.find((c) => c.id === i.category_id)?.name;
      return {
        id: i.id,
        // 위젯은 할 일 하나를 한 줄로 보여 준다.
        text: i.text.replace(/\s*[\r\n]+\s*/g, ' '),
        ...(category ? { category } : {}),
      };
    }),
    total: left.length,
    done: [],
    last: '',
  };
}
