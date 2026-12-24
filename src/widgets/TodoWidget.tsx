import { Button, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonStyle,
  containerBackground,
  contentShape,
  contentTransition,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  offset,
  shapes,
  strikethrough,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type TodoWidgetProps = {
  items: { id: string; text: string; category?: string }[];
  total: number;
  /** 위젯에서 완료했고 앱이 아직 가져가지 않은 할 일 */
  done: string[];
  /** 방금 완료한 할 일. 되돌릴 수 있게 자리에 남겨 둔다. 없으면 ''(위젯 저장소는 null을 담지 못한다). */
  last: string;
};

// 'widget' 함수는 본문만 위젯으로 넘어간다. 바깥의 상수나 토큰을 쓸 수 없어 색을 안에 적는다.
function TodoWidgetView(props: TodoWidgetProps, environment: WidgetEnvironment) {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const bg = dark ? '#171719' : '#fafbfc';
  const title = dark ? '#fafbfc' : '#292c3d';
  const secondary = dark ? '#a3a5ae' : '#686a76';
  const small = environment.widgetFamily === 'systemSmall';

  const done = props.done ?? [];
  const left = Math.max(0, (props.total ?? 0) - done.length);
  // 앱을 업데이트한 직후에는 id가 없는 옛 기록이 남아 있을 수 있다.
  const shown = (props.items ?? [])
    .filter((item) => item.id && (item.id === props.last || !done.includes(item.id)))
    .slice(0, small ? 3 : 4);
  const empty = shown.length === 0 && left === 0;

  const count = (
    <Text
      modifiers={[
        font({ size: small ? 38 : 46, weight: 'ultraLight' }),
        foregroundStyle(title),
        contentTransition('numericText'),
        accessibilityLabel(`남은 할 일 ${left}개`),
      ]}>
      {`${left}`}
    </Text>
  );
  const nothing = (
    <Text modifiers={[font({ size: small ? 14 : 15 }), foregroundStyle(title)]}>
      남은 할 일이 없어요
    </Text>
  );
  const rows = shown.map((item) => {
    const checked = done.includes(item.id);
    return (
      <HStack key={item.id} spacing={0}>
        <Button
          modifiers={[
            buttonStyle('plain'),
            accessibilityLabel(`${item.text} ${checked ? '되돌리기' : '완료'}`),
          ]}
          // 돌려준 값이 지금 값에 합쳐져 위젯이 다시 그려진다. 앱은 다음에 열릴 때 done을 가져간다.
          onPress={() =>
            checked
              ? { done: done.filter((id) => id !== item.id), last: '' }
              : { done: [...done, item.id], last: item.id }
          }>
          <Image
            systemName={checked ? 'checkmark.circle.fill' : 'circle'}
            size={small ? 18 : 20}
            color={checked ? title : secondary}
            modifiers={[
              frame({ width: small ? 26 : 30, height: small ? 26 : 28, alignment: 'leading' }),
              contentShape(shapes.rectangle()),
            ]}
          />
        </Button>
        <Text
          modifiers={[
            font({ size: small ? 14 : 15 }),
            foregroundStyle(checked ? secondary : title),
            strikethrough({ isActive: checked, pattern: 'solid' }),
            lineLimit(1),
          ]}>
          {item.text}
        </Text>
        <Spacer minLength={8} />
        {!small && item.category ? (
          <Text modifiers={[font({ size: 12 }), foregroundStyle(secondary), lineLimit(1)]}>
            {item.category}
          </Text>
        ) : null}
      </HStack>
    );
  });

  const fill = [
    frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
    containerBackground(bg, 'widget'),
    widgetURL('tick://'),
  ];
  if (small) {
    return (
      <VStack alignment="leading" spacing={2} modifiers={fill}>
        {empty ? nothing : count}
        <Spacer minLength={0} />
        {rows}
      </VStack>
    );
  }
  return (
    <HStack alignment="top" spacing={12} modifiers={fill}>
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[frame({ minWidth: 76, maxHeight: Infinity, alignment: 'topLeading' })]}>
        {empty ? nothing : count}
        {empty ? null : (
          // 큰 숫자와 +의 둥근 왼쪽 끝에 맞춰 보이도록 2pt 들인다.
          <Text modifiers={[font({ size: 12 }), foregroundStyle(secondary), offset({ x: 2, y: 0 })]}>
            남은 할 일
          </Text>
        )}
        <Spacer minLength={0} />
        <Link
          destination="tick://compose?mode=todo"
          modifiers={[accessibilityLabel('할 일 추가'), offset({ x: -1, y: 0 })]}>
          <ZStack>
            <Image systemName="circle.fill" size={34} color="#67beff" />
            <Image systemName="plus" size={16} color="#ffffff" />
          </ZStack>
        </Link>
      </VStack>
      {empty ? null : (
        <VStack
          alignment="leading"
          spacing={7}
          modifiers={[frame({ maxWidth: Infinity, alignment: 'topLeading' })]}>
          {rows}
        </VStack>
      )}
    </HStack>
  );
}

export const TodoWidget = createWidget<TodoWidgetProps>('TodoWidget', TodoWidgetView, {
  items: [],
  total: 0,
  done: [],
  last: '',
});
