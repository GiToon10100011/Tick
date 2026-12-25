import * as Haptics from 'expo-haptics';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactElement,
} from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputKeyPressEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { useData } from '@/data/dataStore';
import type { Item, Kind } from '@/data/types';
import { isMac, platform } from '@/desktop/modKey';
import { inputColor } from '@/theme/inputColor';
import { radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { Chip } from '@/ui/Chip';
import { Crossfade } from '@/ui/Crossfade';
import { IconButton, type IconName } from '@/ui/IconButton';
import { keyAction } from './composeRules';
import { useUi } from './uiStore';

const isWeb = Platform.OS === 'web';

const SWIPE_DISTANCE = 48;
const PAD_Y = space[10];
// iOS 입력칸은 lineHeight 없이 그려 한 줄이 안내 문구보다 낮다. 그만큼 더 띄워 글자 위치를 맞춘다.
const INPUT_PAD_Y = isWeb ? PAD_Y : space[12];
const MAX_HEIGHT = type.body.lineHeight * 6 + PAD_Y * 2;
// 버튼과 분류 칩 사이가 좁아서 본문만큼 키우면 안내 문구가 잘린다.
const MAX_SCALE = 1.5;

const MODES: Record<Kind, { icon: IconName; hint: string; switchLabel: string }> = {
  todo: { icon: 'circle', hint: '할 일 추가…', switchLabel: '메모로 전환' },
  memo: { icon: 'align-left', hint: '메모 남기기…', switchLabel: '할 일로 전환' },
};

function add(): Item | null {
  const { mode, draft, composeCategory, afterAdd } = useUi.getState();
  const item = useData.getState().addItem({ text: draft, kind: mode, category_id: composeCategory });
  if (item) afterAdd(item);
  return item;
}

function switchMode() {
  useUi.getState().toggleMode();
  if (!isWeb) void Haptics.selectionAsync();
}

/** 웹의 textarea는 스스로 늘어나지 않아 내용에 맞춰 높이를 정한다. */
function fitHeight(input: ComponentRef<typeof TextInput> | null) {
  if (!isWeb || !input) return;
  const area = input as unknown as HTMLTextAreaElement;
  area.style.height = 'auto';
  area.style.height = `${Math.min(area.scrollHeight, MAX_HEIGHT)}px`;
}

type Props = {
  /** 이 화면이 맨 앞에 있는지. 뒤에 있는 화면은 웹에서 초점을 받지 못해, 앞으로 나온 뒤에 옮긴다. */
  active?: boolean;
  /** 분류 칩을 누르면 부른다. 없으면 칩을 보여 주지 않는다. */
  onPickCategory?: () => void;
  /** 새 항목을 저장한 뒤 부른다. */
  onAdd?: (item: Item) => void;
};

export function Composer({ active = true, onPickCategory, onAdd }: Props) {
  const { colors, scheme } = useTheme();
  const mode = useUi((s) => s.mode);
  const draft = useUi((s) => s.draft);
  const focusToken = useUi((s) => s.focusToken);
  const categoryId = useUi((s) => s.composeCategory);
  const categoryName = useData((s) => s.view.categories.find((c) => c.id === categoryId)?.name);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const handledToken = useRef(0);
  const [focused, setFocused] = useState(false);
  const { icon, hint, switchLabel } = MODES[mode];
  const { lineHeight, ...font } = type.body;

  useEffect(() => {
    if (!active || focusToken === handledToken.current) return;
    handledToken.current = focusToken;
    if (focusToken > 0) input.current?.focus();
  }, [active, focusToken]);

  useLayoutEffect(() => fitHeight(input.current), [draft]);

  function submit() {
    const item = add();
    if (item) onAdd?.(item);
  }

  // 웹에서는 버튼을 누르면 입력칸이 포커스를 잃으므로 이어서 쓸 수 있게 되돌린다.
  function keepTyping(action: () => void) {
    action();
    if (isWeb) input.current?.focus();
  }

  function onWebKey(event: TextInputKeyPressEvent) {
    const e = event.nativeEvent as unknown as KeyboardEvent;
    const action = keyAction(
      {
        key: e.key,
        mod: isMac(platform) ? e.metaKey : e.ctrlKey,
        shift: e.shiftKey,
        // 한글을 조합하는 중의 Enter는 글자를 확정하는 키라서 저장으로 보지 않는다.
        composing: e.isComposing || e.keyCode === 229,
      },
      mode,
    );
    if (!action) return;
    event.preventDefault();
    submit();
  }

  const card = (
    <View
      collapsable={false}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: focused ? colors.focus : colors.hairline },
      ]}
    >
      <IconButton icon={icon} label={switchLabel} onPress={() => keepTyping(switchMode)} />
      <View style={styles.field}>
        {draft === '' && (
          <Crossfade id={mode} style={styles.hint}>
            <AppText
              role="body"
              color="placeholder"
              maxFontSizeMultiplier={MAX_SCALE}
              numberOfLines={1}
              aria-hidden
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {hint}
            </AppText>
          </Crossfade>
        )}
        <TextInput
          ref={input}
          accessibilityLabel={hint}
          multiline
          rows={isWeb ? 1 : undefined}
          value={draft}
          onChangeText={useUi.getState().setDraft}
          submitBehavior={mode === 'todo' ? 'submit' : 'newline'}
          onSubmitEditing={isWeb ? undefined : submit}
          onKeyPress={isWeb ? onWebKey : undefined}
          onLayout={isWeb ? () => fitHeight(input.current) : undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardAppearance={scheme}
          maxFontSizeMultiplier={MAX_SCALE}
          selectionColor={colors.focus}
          style={[font, isWeb && { lineHeight }, styles.input, { color: inputColor(colors) }]}
        />
      </View>
      {onPickCategory && (
        <View style={styles.category}>
          <Chip
            label={categoryName ?? '미분류'}
            selected={categoryName !== undefined}
            onPress={onPickCategory}
          />
        </View>
      )}
      <IconButton
        filled
        icon="arrow-up"
        label="추가"
        disabled={draft.trim() === ''}
        onPress={() => keepTyping(submit)}
      />
    </View>
  );

  return isWeb ? card : <SwipeToSwitch>{card}</SwipeToSwitch>;
}

/** 좌우 어느 쪽으로 밀어도 모드를 바꾼다. 웹에서는 글을 끌어서 고르는 동작과 겹치므로 쓰지 않는다. */
function SwipeToSwitch({ children }: { children: ReactElement }) {
  const pan = usePanGesture({
    testID: 'compose-swipe',
    activeOffsetX: [-24, 24],
    failOffsetY: [-12, 12],
    runOnJS: true,
    onDeactivate: (e) => {
      if (!e.canceled && Math.abs(e.translationX) >= SWIPE_DISTANCE) switchMode();
    },
  });
  return <GestureDetector gesture={pan}>{children}</GestureDetector>;
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'flex-end',
    borderRadius: radius.card,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space[4],
    padding: space[6],
  },
  field: { flex: 1 },
  hint: {
    left: space[4],
    pointerEvents: 'none',
    position: 'absolute',
    right: space[4],
    top: PAD_Y,
  },
  input: {
    maxHeight: MAX_HEIGHT,
    minHeight: 44,
    // 웹의 기본 외곽선 대신 카드 테두리로 포커스를 보여 준다. 기본값인 auto는 두께가 0이어도 그려진다.
    outlineStyle: 'solid',
    outlineWidth: 0,
    paddingBottom: INPUT_PAD_Y,
    paddingHorizontal: space[4],
    paddingTop: INPUT_PAD_Y,
    resize: 'none',
    textAlignVertical: 'top',
  } as object,
  category: { marginBottom: space[4], marginRight: space[4], maxWidth: 112 },
});
