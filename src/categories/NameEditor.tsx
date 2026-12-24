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

  function save(text: string) {
    const reason = validateName(text, others);
    setProblem(reason);
    if (reason !== null) return;
    useData.getState().updateCategory(category.id, { name: text });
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
        // 마지막 글자가 name에 반영되기 전에 Enter가 먼저 올 수 있어, 입력칸이 알려 준 글자로 저장한다.
        onSubmitEditing={(e) => save(e.nativeEvent.text)}
      />
      {problem !== null && (
        <AppText role="ui" color="title" accessibilityRole="alert">
          {problem}
        </AppText>
      )}
      <View style={styles.actions}>
        <Button variant="ghost" label="취소" onPress={onDone} />
        <Button variant="primary" label="저장" onPress={() => save(name)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: space[12], paddingVertical: space[8] },
  actions: { flexDirection: 'row', gap: space[8], justifyContent: 'flex-end' },
});
