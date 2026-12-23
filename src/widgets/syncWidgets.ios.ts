import { useData } from '@/data/dataStore';

import { MemoWidget } from './MemoWidget';
import { TodoWidget } from './TodoWidget';

/** 목록이 바뀔 때마다 홈 화면 위젯에 남은 할 일을 보낸다. 앱이 뜰 때 한 번만 부른다. */
export function syncWidgets() {
  MemoWidget.updateSnapshot({});
  useData.subscribe((now, before) => {
    // 저장된 목록을 열기 전에는 보내지 않는다. 앱을 켤 때마다 위젯이 잠깐 비기 때문이다.
    if (now.userId === null && before.userId === null) return;
    if (now.view === before.view) return;
    const left = now.view.items.filter((i) => i.kind === 'todo' && !i.is_archived);
    TodoWidget.updateSnapshot({ items: left.slice(0, 5).map((i) => i.text), total: left.length });
  });
}
