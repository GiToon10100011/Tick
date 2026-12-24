import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useData } from '@/data/dataStore';
import type { Category } from '@/data/types';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';

import { validateName } from './categories';

type Props = { category: Category; others: Category[]; onDone: () => void };

/** 카테고리 줄 자리에서 이름을 고친다. */
export function NameEditor({ category, others, onDone }: Props) {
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
  editor: { gap: space[12], paddingVertical: space[8] },
  actions: { flexDirection: 'row', gap: space[8], justifyContent: 'flex-end' },
});
