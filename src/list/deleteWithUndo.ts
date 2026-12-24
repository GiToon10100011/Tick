import { useData } from '@/data/dataStore';
import type { Item } from '@/data/types';
import { useSnackbar } from '@/ui/Snackbar';

/** 항목을 지운다. 5초 동안 되돌릴 수 있다. */
export function deleteWithUndo(item: Item) {
  useData.getState().deleteItem(item.id);
  useSnackbar.getState().show('삭제했어요', {
    label: '실행 취소',
    onPress: () => useData.getState().undeleteItem(item),
    // 줄이 사라지면 키보드나 VoiceOver로 5초 안에 찾아가기 어렵다.
    focus: true,
  });
}
