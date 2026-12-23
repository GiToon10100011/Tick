import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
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
  const items = props.items ?? [];
  const total = props.total ?? 0;
  const small = environment.widgetFamily === 'systemSmall';
  const shown = items.slice(0, small ? 3 : 5);

  return (
    <VStack
      alignment="leading"
      // 중간 크기는 여섯 줄이 들어가야 해서 간격을 줄인다. 넘치면 글이 위젯 여백까지 밀려난다.
      spacing={small ? 6 : 4}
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
        <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle(secondary)]}>
          {total > 0 ? String(total) : ''}
        </Text>
      </HStack>
      {shown.length === 0 ? (
        <Text modifiers={[font({ size: 14 }), foregroundStyle(title)]}>남은 할 일이 없어요</Text>
      ) : (
        shown.map((text, index) => (
          <Text
            key={String(index)}
            modifiers={[font({ size: 14 }), foregroundStyle(title), lineLimit(1)]}>
            {text}
          </Text>
        ))
      )}
    </VStack>
  );
}

export const TodoWidget = createWidget<TodoWidgetProps>('TodoWidget', TodoWidgetView, {
  items: [],
  total: 0,
});
