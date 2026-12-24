import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { CategorySheet } from '@/categories/CategorySheet';
import { type EditDraft, useUi } from '@/compose/uiStore';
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

const UNTOUCHED: EditDraft = {};

export default function EditItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useData((s) => s.view.items.find((i) => i.id === id));
  const lastSeen = useRef(item);
  const categories = useData((s) => s.view.categories);
  const edits = useUi((s) => s.edits[id]) ?? UNTOUCHED;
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
  // 열자마자 달라져 있으면 지난번에 저장하지 못하고 닫힌 것이다.
  const [restored] = useState(dirty);

  function leave() {
    useUi.getState().clearEdit(id);
    setLeaving(true);
  }

  async function askToDiscard() {
    const ok = await confirm({
      title: '변경한 내용을 버릴까요?',
      message: '저장하지 않은 변경은 사라져요.',
      confirmLabel: '버리기',
    });
    if (ok) leave();
  }

  usePreventRemove(dirty && !leaving, () => void askToDiscard());

  // 나가도 된다고 화면에 반영된 뒤에 나간다. 먼저 나가면 위의 확인이 다시 막는다.
  useEffect(() => {
    if (leaving) router.dismissTo('/');
  }, [leaving]);

  useEffect(() => {
    if (item === undefined) {
      if (lastSeen.current !== undefined) deletedElsewhere(lastSeen.current);
      setLeaving(true);
    }
    lastSeen.current = item;
  }, [item]);

  if (item === undefined) return null;

  function close() {
    if (dirty) void askToDiscard();
    else leave();
  }

  function save() {
    if (changed) useData.getState().updateItem(id, patch);
    leave();
  }

  function archive(current: Item) {
    // 고치던 내용도 함께 저장한다. 비워 둔 본문은 저장할 수 없으므로 원래 글이 남는다.
    if (changed) useData.getState().updateItem(id, patch);
    archiveWithUndo({ ...current, ...patch });
    leave();
  }

  /** 원래 값으로 돌려놓은 것은 고치지 않은 것으로 둔다. */
  function edit<K extends keyof EditDraft>(current: Item, key: K, next: Item[K]) {
    useUi.getState().setEdit(id, { [key]: next === current[key] ? undefined : next });
  }

  const body = (
    <>
      {restored && <AppText role="caption">저장하지 않은 내용을 불러왔어요</AppText>}
      <TextField
        label="내용"
        multiline
        value={text}
        onChangeText={(next) => edit(item, 'text', next)}
      />
      <View style={styles.group}>
        <AppText role="ui">종류</AppText>
        <View style={styles.chips}>
          {KINDS.map((k) => (
            <Chip
              key={k.kind}
              label={k.label}
              selected={k.kind === kind}
              onPress={() => edit(item, 'kind', k.kind)}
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
        onSelect={(next) => edit(item, 'category_id', next)}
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

/** 고치는 동안 항목이 사라졌을 때. 고치던 글은 잃지 않도록 새 글로 남긴다. */
function deletedElsewhere(item: Item): void {
  const { userId, view, addItem } = useData.getState();
  // 로그아웃했거나 다른 창이 저장소를 가져간 것이면 삭제된 것이 아니므로 고치던 내용을 둔다.
  if (item.user_id !== userId) return;
  const { text, kind = item.kind, category_id = item.category_id } = changes(
    item,
    useUi.getState().edits[item.id] ?? UNTOUCHED,
  );
  useUi.getState().clearEdit(item.id);
  if (text === undefined) {
    useSnackbar.getState().show('다른 기기에서 삭제된 항목이에요');
    return;
  }
  const known = view.categories.some((c) => c.id === category_id);
  addItem({ text, kind, category_id: known ? category_id : null });
  useSnackbar.getState().show('다른 기기에서 삭제된 항목이라 고치던 내용을 새 글로 남겼어요');
}

/** 저장할 수 있고 실제로 달라진 값만 고른다. */
function changes(item: Item, draft: EditDraft): EditDraft {
  const patch: EditDraft = {};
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
