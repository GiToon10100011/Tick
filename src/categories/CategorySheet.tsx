import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, View, type TextInput } from 'react-native';

import { useData } from '@/data/dataStore';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { OptionRow } from '@/ui/OptionRow';
import { Sheet } from '@/ui/Sheet';
import { TextField } from '@/ui/TextField';

import { sortCategories, validateName } from './categories';
import { CategoryRow } from './CategoryRow';

type PickerProps = {
  onSelect: (id: string | null) => void;
  selected: string | null;
  /** 카테고리를 고르지 않은 자리의 이름. 볼 때는 전체, 분류할 때는 미분류. */
  allLabel: '전체' | '미분류';
  /** 줄마다 이름 변경과 삭제를 붙인다. */
  manage?: boolean;
};

type Props = PickerProps & { visible: boolean; onClose: () => void };

export function CategorySheet({ visible, onClose, onSelect, ...picker }: Props) {
  const [shows, setShows] = useState(0);

  return (
    <Sheet
      visible={visible}
      title="카테고리"
      onClose={onClose}
      onShow={() => setShows((n) => n + 1)}
    >
      <Picker
        {...picker}
        shows={shows}
        onSelect={(id) => {
          onSelect(id);
          onClose();
        }}
      />
    </Sheet>
  );
}

// 입력한 글은 시트와 함께 사라져야 하므로 시트 안에서 기억한다.
function Picker({
  onSelect,
  selected,
  allLabel,
  manage = false,
  shows,
}: PickerProps & { shows: number }) {
  const categories = useData((s) => s.view.categories);
  const [query, setQuery] = useState('');
  const field = useRef<ComponentRef<typeof TextInput>>(null);

  // iPhone에서는 자판이 목록을 가리므로 누를 때만 연다. 웹의 Modal은 열린 직후의 초점을
  // 닫을 때 돌아갈 곳으로 기억하므로, 그보다 먼저 가져가는 autoFocus 대신 한 박자 늦게 옮긴다.
  // 편집 시트 위에 열리면 다 열릴 때까지 아래 시트가 초점을 도로 가져가므로, 그때 다시 옮긴다.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const frame = requestAnimationFrame(() => field.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [shows]);

  const find = (text: string) => {
    const name = text.trim();
    const same = (row: { name: string }) => row.name === name;
    const rows = [{ id: null, name: allLabel }, ...sortCategories(categories)]
      .filter((row) => row.name.toLowerCase().includes(name.toLowerCase()))
      .sort((a, b) => Number(same(b)) - Number(same(a)));
    const isNew = name !== '' && !rows.some(same);
    return { name, rows, isNew, problem: isNew ? validateName(name, categories) : null };
  };
  const { name, rows, isNew, problem } = find(query);

  const create = (as: string) => onSelect(useData.getState().addCategory(as).id);
  // 마지막 글자가 query에 반영되기 전에 Enter가 먼저 올 수 있어, 입력칸이 알려 준 글자로 찾는다.
  const submit = (text: string) => {
    const found = find(text);
    if (found.name === '') return;
    if (found.rows.length > 0) onSelect(found.rows[0].id);
    else if (!found.problem) create(found.name);
  };

  return (
    <>
      <TextField
        ref={field}
        label="카테고리 이름"
        placeholder="찾거나 새로 만들기"
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={(e) => submit(e.nativeEvent.text)}
        // 웹은 submitBehavior를 몰라 Enter를 누르면 초점을 잃는다.
        blurOnSubmit={false}
        returnKeyType="done"
        autoCorrect={false}
      />
      <View style={styles.rows}>
        {rows.map((row) =>
          manage && row.id !== null ? (
            <CategoryRow
              key={row.id}
              category={row}
              others={categories.filter((c) => c.id !== row.id)}
              selected={row.id === selected}
              onPress={() => onSelect(row.id)}
            />
          ) : (
            <OptionRow
              key={row.id ?? 'all'}
              label={row.name}
              selected={row.id === selected}
              onPress={() => onSelect(row.id)}
            />
          ),
        )}
        {isNew && !problem && (
          <OptionRow icon="plus" label={`'${name}' 만들기`} onPress={() => create(name)} />
        )}
        {problem && (
          <AppText role="ui" color="title" accessibilityRole="alert" style={styles.problem}>
            {problem}
          </AppText>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // 행의 안쪽 여백만큼 밖으로 내어 글자를 입력칸과 같은 선에 맞춘다.
  rows: { gap: space[4], marginHorizontal: -space[12] },
  problem: { paddingHorizontal: space[12] },
});
