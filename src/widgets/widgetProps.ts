import { selectActive, type SortOrder } from '@/data/selectors';
import type { Snapshot } from '@/data/types';

import type { TodoWidgetProps } from './TodoWidget';

/** 위젯에 보낼 할 일. 가장 큰 위젯에 다섯 줄이 들어가므로 다섯 개까지만 보내고, 전체 수는 따로 보낸다. */
export function toWidgetProps(s: Snapshot, sort: SortOrder): TodoWidgetProps {
  const left = selectActive(s, { view: null, filter: 'todo', sort });
  return {
    // 위젯은 할 일 하나를 한 줄로 보여 준다.
    items: left.slice(0, 5).map((i) => i.text.replace(/\s*[\r\n]+\s*/g, ' ')),
    total: left.length,
  };
}
