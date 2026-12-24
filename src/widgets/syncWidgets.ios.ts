import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';

import { MemoWidget } from './MemoWidget';
import { TodoWidget } from './TodoWidget';
import { toWidgetProps } from './widgetProps';

/** 목록이나 정렬이 바뀌면 홈 화면 위젯에 남은 할 일을 보낸다. 앱이 뜰 때 한 번만 부른다. */
export function syncWidgets() {
  let sent = '';
  const send = () => {
    const props = toWidgetProps(useData.getState().view, useUi.getState().sortActive);
    // 위젯을 새로 그리는 횟수는 iOS가 제한하므로 보이는 내용이 바뀔 때만 보낸다.
    const next = JSON.stringify(props);
    if (next === sent) return;
    sent = next;
    TodoWidget.updateSnapshot(props);
  };

  MemoWidget.updateSnapshot({});
  useData.subscribe((now, before) => {
    // 저장된 목록을 열기 전에는 보내지 않는다. 앱을 켤 때마다 위젯이 잠깐 비기 때문이다.
    if (now.userId === null && before.userId === null) return;
    if (now.view !== before.view) send();
  });
  useUi.subscribe((now, before) => {
    if (useData.getState().userId !== null && now.sortActive !== before.sortActive) send();
  });
}
