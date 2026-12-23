import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useData } from '@/data/dataStore';
import type { Category } from '@/data/types';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { IconButton } from '@/ui/IconButton';
import { TextField } from '@/ui/TextField';

import { moveCategory, sortCategories, validateName } from './categories';

/** 카테고리의 이름, 순서를 바꾸고 삭제한다. */
export function CategoryManager() {
  const list = useData((s) => s.view.categories);
  const categories = useMemo(() => sortCategories(list), [list]);
  const [editingId, setEditingId] = useState<string | null>(null);

  function move(id: string, direction: -1 | 1) {
    for (const { id: moved, position } of moveCategory(categories, id, direction)) {
      useData.getState().updateCategory(moved, { position });
    }
  }

  async function remove(category: Category) {
    const ok = await confirm({
      title: `'${category.name}' 카테고리를 삭제할까요?`,
      message: '안의 항목은 전체에 남아요.',
      confirmLabel: '삭제',
    });
    if (ok) useData.getState().deleteCategory(category.id);
  }

  if (categories.length === 0) {
    return (
      <AppText role="body" color="secondary">
        아직 카테고리가 없어요. 홈에서 + 버튼을 눌러 만들 수 있어요.
      </AppText>
    );
  }

  return (
    <View style={styles.list}>
      {categories.map((category, index) =>
        category.id === editingId ? (
          <NameEditor
            key={category.id}
            category={category}
            others={categories.filter((c) => c.id !== category.id)}
            onDone={() => setEditingId(null)}
          />
        ) : (
          <View key={category.id} style={styles.row}>
            <AppText role="body" numberOfLines={2} style={styles.name}>
              {category.name}
            </AppText>
            <IconButton
              icon="chevron-up"
              label={`${category.name} 위로`}
              disabled={index === 0}
              onPress={() => move(category.id, -1)}
            />
            <IconButton
              icon="chevron-down"
              label={`${category.name} 아래로`}
              disabled={index === categories.length - 1}
              onPress={() => move(category.id, 1)}
            />
            <IconButton
              icon="edit-2"
              label={`${category.name} 이름 변경`}
              onPress={() => setEditingId(category.id)}
            />
            <IconButton icon="trash-2" label={`${category.name} 삭제`} onPress={() => void remove(category)} />
          </View>
        ),
      )}
    </View>
  );
}

type EditorProps = { category: Category; others: Category[]; onDone: () => void };

function NameEditor({ category, others, onDone }: EditorProps) {
  const [name, setName] = useState(category.name);
  const [problem, setProblem] = useState<string | null>(null);

  function save() {
    const reason = validateName(name, others);
    setProblem(reason);
    if (reason !== null) return;
    useData.getState().updateCategory(category.id, { name });
    onDone();
  }

  return (
    <View style={styles.editor}>
      <TextField
        label="카테고리 이름"
        value={name}
        onChangeText={(next) => {
          setName(next);
          setProblem(null);
        }}
        autoFocus
        returnKeyType="done"
        blurOnSubmit={false}
        onSubmitEditing={save}
      />
      {problem !== null && (
        <AppText role="ui" color="title" accessibilityRole="alert">
          {problem}
        </AppText>
      )}
      <View style={styles.actions}>
        <Button variant="ghost" label="취소" onPress={onDone} />
        <Button variant="primary" label="저장" onPress={save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[4] },
  // 마지막 아이콘의 오른쪽 끝이 24px에 오도록 버튼의 안쪽 여백만큼 당긴다.
  row: { alignItems: 'center', flexDirection: 'row', marginRight: -space[12], minHeight: 44 },
  name: { flex: 1 },
  editor: { gap: space[12], paddingVertical: space[8] },
  actions: { flexDirection: 'row', gap: space[8], justifyContent: 'flex-end' },
});
