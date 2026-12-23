import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { CategorySheet } from '@/categories/CategorySheet';
import { useData } from '@/data/dataStore';
import type { Item, Kind } from '@/data/types';
import { archiveWithUndo } from '@/list/archiveWithUndo';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { confirm } from '@/ui/confirm';
import { Sheet, SheetPanel } from '@/ui/Sheet';
import { useSnackbar } from '@/ui/Snackbar';
import { TextField } from '@/ui/TextField';

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'todo', label: '할 일' },
  { kind: 'memo', label: '메모' },
];

/** 사용자가 고친 값만 담는다. 손대지 않은 값은 다른 기기의 변경을 그대로 따라간다. */
type Draft = { text?: string; kind?: Kind; category_id?: string | null };

export default function EditItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useData((s) => s.view.items.find((i) => i.id === id));
  const [existed] = useState(item !== undefined);
  const categories = useData((s) => s.view.categories);
  const [edits, setDraft] = useState<Draft>({});
  const [picking, setPicking] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // 고른 카테고리가 그사이 지워졌으면 고르지 않은 것으로 본다.
  const known = edits.category_id == null || categories.some((c) => c.id === edits.category_id);
  const draft = known ? edits : { ...edits, category_id: undefined };

  const text = draft.text ?? item?.text ?? '';
  const kind = draft.kind ?? item?.kind ?? 'todo';
  const categoryId = draft.category_id !== undefined ? draft.category_id : (item?.category_id ?? null);
  const categoryName = categories.find((c) => c.id === categoryId)?.name;
  const blank = text.trim() === '';
  const patch = item === undefined ? {} : changes(item, draft);
  const changed = Object.keys(patch).length > 0;
  const dirty = item !== undefined && (changed || blank);

  async function askToDiscard() {
    const ok = await confirm({
      title: '변경한 내용을 버릴까요?',
      message: '저장하지 않은 변경은 사라져요.',
      confirmLabel: '버리기',
    });
    if (ok) setLeaving(true);
  }

  usePreventRemove(dirty && !leaving, () => void askToDiscard());

  // 나가도 된다고 화면에 반영된 뒤에 나간다. 먼저 나가면 위의 확인이 다시 막는다.
  useEffect(() => {
    if (leaving) router.dismissTo('/');
  }, [leaving]);

  const missing = item === undefined;
  useEffect(() => {
    if (!missing) return;
    if (existed) useSnackbar.getState().show('다른 기기에서 삭제된 항목이에요');
    setLeaving(true);
  }, [missing, existed]);

  if (item === undefined) return null;

  function close() {
    if (dirty) void askToDiscard();
    else setLeaving(true);
  }

  function save() {
    if (changed) useData.getState().updateItem(id, patch);
    setLeaving(true);
  }

  function archive(current: Item) {
    // 고치던 내용도 함께 저장한다. 비워 둔 본문은 저장할 수 없으므로 원래 글이 남는다.
    if (changed) useData.getState().updateItem(id, patch);
    archiveWithUndo({ ...current, ...patch });
    setLeaving(true);
  }

  const body = (
    <>
      <TextField
        label="내용"
        multiline
        value={text}
        onChangeText={(next) => setDraft((d) => ({ ...d, text: next }))}
      />
      <View style={styles.group}>
        <AppText role="ui">종류</AppText>
        <View style={styles.chips}>
          {KINDS.map((k) => (
            <Chip
              key={k.kind}
              label={k.label}
              selected={k.kind === kind}
              onPress={() => setDraft((d) => ({ ...d, kind: k.kind }))}
            />
          ))}
        </View>
      </View>
      <View style={styles.group}>
        <AppText role="ui">분류</AppText>
        <View style={styles.chips}>
          <Chip
            label={categoryName ?? '미분류'}
            selected={categoryName !== undefined}
            onPress={() => setPicking(true)}
          />
        </View>
      </View>
      <View style={styles.actions}>
        {!item.is_archived && (
          <Button
            variant="ghost"
            label={kind === 'todo' ? '완료' : '보관'}
            onPress={() => archive(item)}
          />
        )}
        <Button variant="primary" label="저장" disabled={blank} onPress={save} />
      </View>
      <CategorySheet
        visible={picking}
        allLabel="미분류"
        selected={categoryId}
        onSelect={(next) => setDraft((d) => ({ ...d, category_id: next }))}
        onClose={() => setPicking(false)}
      />
    </>
  );

  // iOS는 화면 자체가 시트로 열리므로(_layout의 presentation) 내용만 그린다.
  return Platform.OS === 'web' ? (
    <Sheet visible title="편집" onClose={close}>
      {body}
    </Sheet>
  ) : (
    <SheetPanel title="편집" onClose={close}>
      {body}
    </SheetPanel>
  );
}

/** 저장할 수 있고 실제로 달라진 값만 고른다. */
function changes(item: Item, draft: Draft): Draft {
  const patch: Draft = {};
  const text = draft.text?.trim();
  if (text && text !== item.text) patch.text = text;
  if (draft.kind !== undefined && draft.kind !== item.kind) patch.kind = draft.kind;
  if (draft.category_id !== undefined && draft.category_id !== item.category_id) {
    patch.category_id = draft.category_id;
  }
  return patch;
}

const styles = StyleSheet.create({
  group: { gap: space[8] },
  chips: { flexDirection: 'row', gap: space[8] },
  actions: { flexDirection: 'row', gap: space[8], justifyContent: 'flex-end' },
});
