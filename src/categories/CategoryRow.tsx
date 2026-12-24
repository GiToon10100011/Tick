import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Category } from '@/data/types';
import { IconButton } from '@/ui/IconButton';
import { OptionRow } from '@/ui/OptionRow';
import { useReveal } from '@/ui/useReveal';

import { NameEditor } from './NameEditor';
import { removeCategory } from './removeCategory';

/** 44px 아이콘 버튼 두 개. */
const TOOLS_WIDTH = 88;

type Props = {
  category: Category;
  others: Category[];
  selected: boolean;
  onPress: () => void;
  /** 마우스를 올리거나 키보드 초점이 왔을 때만 수정 · 삭제 버튼을 보인다. */
  quiet?: boolean;
};

/** 카테고리를 고르고, 그 자리에서 이름을 바꾸거나 지우는 줄. */
export function CategoryRow({ category, others, selected, onPress, quiet = false }: Props) {
  const [editing, setEditing] = useState(false);
  const { revealed, revealProps } = useReveal();
  const hidden = quiet && !revealed;

  if (editing) {
    return <NameEditor category={category} others={others} onDone={() => setEditing(false)} />;
  }

  return (
    <View {...revealProps} style={styles.row}>
      <View style={styles.option}>
        <OptionRow
          label={category.name}
          selected={selected}
          onPress={onPress}
          inset={hidden ? 0 : TOOLS_WIDTH}
        />
      </View>
      <View pointerEvents={hidden ? 'none' : 'auto'} style={[styles.tools, hidden && styles.hidden]}>
        <IconButton icon="edit-2" label={`${category.name} 이름 변경`} onPress={() => setEditing(true)} />
        <IconButton icon="trash-2" label={`${category.name} 삭제`} onPress={() => void removeCategory(category)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row' },
  option: { flex: 1 },
  // 줄 전체를 덮는 이름 버튼 위에 겹쳐, 줄은 통째로 강조되고 두 버튼은 따로 강조된다.
  tools: { flexDirection: 'row', position: 'absolute', right: 0 },
  // 숨은 동안에도 키보드로는 닿아야 하므로 지우지 않고 투명하게 둔다.
  hidden: { opacity: 0 },
});
