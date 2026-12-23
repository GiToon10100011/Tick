import { useData } from '@/data/dataStore';
import type { Item } from '@/data/types';
import { useSnackbar } from '@/ui/Snackbar';

/** 할 일은 완료하고 메모는 보관한다. 3초 동안 되돌릴 수 있다. */
export function archiveWithUndo(item: Item) {
  useData.getState().archiveItem(item.id);
  useSnackbar.getState().show(item.kind === 'todo' ? '완료했어요' : '보관했어요', {
    label: '실행 취소',
    onPress: () => useData.getState().restoreItem(item.id),
  });
}
