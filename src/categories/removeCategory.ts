import { useData } from '@/data/dataStore';
import type { Category } from '@/data/types';
import { confirm } from '@/ui/confirm';

/** 확인을 받고 카테고리를 지운다. 안의 항목은 전체에 남는다. */
export async function removeCategory(category: Category): Promise<void> {
  const ok = await confirm({
    title: `'${category.name}' 카테고리를 삭제할까요?`,
    message: '안의 항목은 전체에 남아요.',
    confirmLabel: '삭제',
  });
  if (ok) useData.getState().deleteCategory(category.id);
}
