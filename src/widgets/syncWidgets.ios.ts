import { AppState } from 'react-native';

import { useUi } from '@/compose/uiStore';
import { useData } from '@/data/dataStore';

import { MemoWidget } from './MemoWidget';
import { TodoWidget } from './TodoWidget';
import { toWidgetProps } from './widgetProps';

/** 남은 할 일을 홈 화면 위젯에 보내고, 위젯에서 완료한 할 일을 가져온다. 앱이 뜰 때 한 번만 부른다. */
export function syncWidgets() {
  let sent = '';
  let queue = Promise.resolve();

  const sync = async () => {
    // 새 목록을 보내면 위젯에서 완료한 기록이 덮어써지므로 먼저 읽는다.
    const saved = await TodoWidget.getTimeline().catch(() => []);
    const done = saved.at(-1)?.props.done ?? [];
    const { userId, view, archiveItem } = useData.getState();
    if (userId !== null) {
      for (const id of done) {
        if (view.items.some((i) => i.id === id && !i.is_archived)) archiveItem(id);
      }
    }
    const props = toWidgetProps(useData.getState().view, useUi.getState().sortActive);
    // 위젯을 새로 그리는 횟수는 iOS가 제한하므로 보이는 내용이 바뀔 때만 보낸다.
    const next = JSON.stringify(props);
    if (next === sent && done.length === 0) return;
    sent = next;
    TodoWidget.updateSnapshot(props);
  };
  // 읽고 보내는 사이에 다른 변경이 끼어들지 않게 한 줄로 세운다.
  const send = () => {
    queue = queue.then(sync).catch(() => {});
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
  AppState.addEventListener('change', (state) => {
    if (state === 'active' && useData.getState().userId !== null) send();
  });
}
