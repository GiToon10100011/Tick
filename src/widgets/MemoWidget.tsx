import { AccessoryWidgetBackground, HStack, Image, Text, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  containerBackground,
  font,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

type MemoWidgetProps = Record<string, never>;

// 잠금화면 위젯은 시스템이 색을 정하므로 색을 지정하지 않는다.
function MemoWidgetView(_props: MemoWidgetProps, environment: WidgetEnvironment) {
  'widget';
  const url = 'tick://compose?mode=memo';

  if (environment.widgetFamily === 'accessoryCircular') {
    return (
      <ZStack
        modifiers={[
          containerBackground('clear', 'widget'),
          widgetURL(url),
          accessibilityLabel('새 메모'),
        ]}>
        <AccessoryWidgetBackground />
        <Image systemName="square.and.pencil" size={22} />
      </ZStack>
    );
  }
  return (
    <HStack spacing={8} modifiers={[containerBackground('clear', 'widget'), widgetURL(url)]}>
      <Image systemName="square.and.pencil" size={18} />
      <Text modifiers={[font({ size: 16, weight: 'medium' })]}>새 메모</Text>
    </HStack>
  );
}

export const MemoWidget = createWidget<MemoWidgetProps>('MemoWidget', MemoWidgetView, {});
