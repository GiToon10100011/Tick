import { HStack, Rectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type TodoWidgetProps = { items: string[]; total: number };

// 'widget' 함수는 본문만 위젯으로 넘어간다. 바깥의 상수나 토큰을 쓸 수 없어 색을 안에 적는다.
function TodoWidgetView(props: TodoWidgetProps, environment: WidgetEnvironment) {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const bg = dark ? '#171719' : '#fafbfc';
  const title = dark ? '#fafbfc' : '#292c3d';
  const secondary = dark ? '#a3a5ae' : '#686a76';
  const hairline = dark ? '#2c2d31' : '#e5e8ec';
  const small = environment.widgetFamily === 'systemSmall';
  const shown = (props.items ?? []).slice(0, small ? 3 : 5);
  const hidden = (props.total ?? 0) - shown.length;

  return (
    <VStack
      alignment="leading"
      // 중간 크기는 머리줄까지 여섯 줄이 들어가야 해서 간격을 줄인다. 넘치면 글이 위젯 여백까지 밀려난다.
      spacing={small ? 7 : 2}
      modifiers={[
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
        containerBackground(bg, 'widget'),
        widgetURL('tick://'),
      ]}>
      <HStack>
        <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle(secondary)]}>
          할 일
        </Text>
        <Spacer />
        {hidden > 0 ? (
          <Text
            modifiers={[
              font({ size: 13, weight: 'medium' }),
              foregroundStyle(secondary),
              accessibilityLabel(`${hidden}개 더 있음`),
            ]}>
            {`+${hidden}`}
          </Text>
        ) : null}
      </HStack>
      {shown.length === 0 ? (
        <Text modifiers={[font({ size: 14 }), foregroundStyle(title)]}>남은 할 일이 없어요</Text>
      ) : (
        shown.flatMap((text, index) => [
          <Rectangle
            key={`rule-${index}`}
            modifiers={[frame({ height: 1 }), foregroundStyle(hairline)]}
          />,
          <Text
            key={`item-${index}`}
            modifiers={[font({ size: 14 }), foregroundStyle(title), lineLimit(1)]}>
            {text}
          </Text>,
        ])
      )}
    </VStack>
  );
}

export const TodoWidget = createWidget<TodoWidgetProps>('TodoWidget', TodoWidgetView, {
  items: [],
  total: 0,
});
