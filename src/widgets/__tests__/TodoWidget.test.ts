import { createWidget } from 'expo-widgets';
import { Children, isValidElement, type ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';

import { TodoWidget, type TodoWidgetProps } from '../TodoWidget';

// 빌드할 때 'widget' 함수는 소스 문자열로 바뀌어 위젯으로 넘어간다. 그 문자열을 위젯처럼 실행해 본다.
jest.mock('expo-widgets', () => ({
  createWidget: jest.fn((_name: string, view: unknown) => view),
}));
jest.mock('@expo/ui/swift-ui', () => ({}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({}));

type Family = 'systemSmall' | 'systemMedium';
type Modifier = { name: string; args: unknown[] };
type Node = { type: string; props: Record<string, unknown> & { modifiers?: Modifier[] } };

const VIEWS = ['Button', 'HStack', 'Image', 'Link', 'Spacer', 'Text', 'VStack', 'ZStack'];
const MODIFIERS = [
  'accessibilityLabel',
  'buttonStyle',
  'containerBackground',
  'contentShape',
  'contentTransition',
  'font',
  'foregroundStyle',
  'frame',
  'lineLimit',
  'offset',
  'strikethrough',
  'widgetURL',
];
const scope: Record<string, unknown> = {
  _jsx: jsxRuntime.jsx,
  _jsxs: jsxRuntime.jsxs,
  shapes: { rectangle: () => 'rectangle' },
  ...Object.fromEntries(VIEWS.map((name) => [name, name])),
  ...Object.fromEntries(
    MODIFIERS.map((name) => [name, (...args: unknown[]): Modifier => ({ name, args })]),
  ),
};
const layout = new Function(...Object.keys(scope), `return (${String(TodoWidget)})`)(
  ...Object.values(scope),
) as (props: TodoWidgetProps, environment: object) => ReactNode;

const nodes = (tree: ReactNode): Node[] =>
  Children.toArray(tree).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    return [child as unknown as Node, ...nodes(child.props.children)];
  });
const modifier = (node: Node, name: string) =>
  node.props.modifiers?.find((m) => m.name === name)?.args[0];
const label = (node: Node) => modifier(node, 'accessibilityLabel') as string;

function draw(props: TodoWidgetProps, widgetFamily: Family = 'systemMedium') {
  const all = nodes(layout(props, { widgetFamily, colorScheme: 'light' }));
  const texts = all.filter((n) => n.type === 'Text');
  const buttons = all.filter((n) => n.type === 'Button');
  return {
    all,
    texts: texts.map((n) => String(n.props.children)),
    buttons: buttons.map(label),
    crossed: texts
      .filter((n) => (modifier(n, 'strikethrough') as { isActive: boolean } | undefined)?.isActive)
      .map((n) => n.props.children),
    /** 위젯은 누른 버튼이 돌려준 값을 지금 값에 합쳐 다시 그린다. */
    press: (name: string): TodoWidgetProps => {
      const button = buttons.find((n) => label(n) === name);
      if (!button) throw new Error(`${name} 버튼이 없다`);
      return { ...props, ...(button.props.onPress as () => Partial<TodoWidgetProps>)() };
    },
  };
}

const five: TodoWidgetProps = {
  items: [
    { id: 'a', text: '우유 사기', category: '장보기' },
    { id: 'b', text: '책 반납' },
    { id: 'c', text: '빵 굽기' },
    { id: 'd', text: '화분 물 주기' },
    { id: 'e', text: '세탁소 들르기' },
  ],
  total: 7,
  done: [],
  last: '',
};

test('중간 크기는 남은 수와 네 줄, 카테고리, 추가 버튼을 보여 준다', () => {
  const { all, texts, buttons } = draw(five);
  expect(texts).toEqual([
    '7',
    '남은 할 일',
    '우유 사기',
    '장보기',
    '책 반납',
    '빵 굽기',
    '화분 물 주기',
  ]);
  expect(buttons).toEqual(['우유 사기 완료', '책 반납 완료', '빵 굽기 완료', '화분 물 주기 완료']);
  const links = all.filter((n) => n.type === 'Link');
  expect(links.map((n) => n.props.destination)).toEqual(['tick://compose?mode=todo']);
  expect(links.map(label)).toEqual(['할 일 추가']);
});

test('작은 크기는 남은 수와 세 줄만 보여 준다', () => {
  const { all, texts, buttons } = draw(five, 'systemSmall');
  expect(texts).toEqual(['7', '우유 사기', '책 반납', '빵 굽기']);
  expect(buttons).toHaveLength(3);
  expect(all.some((n) => n.type === 'Link')).toBe(false);
});

test('동그라미를 누르면 자리에서 완료로 바뀌고 남은 수가 준다', () => {
  const { texts, crossed, buttons } = draw(draw(five).press('책 반납 완료'));
  expect(texts[0]).toBe('6');
  expect(crossed).toEqual(['책 반납']);
  expect(buttons).toEqual([
    '우유 사기 완료',
    '책 반납 되돌리기',
    '빵 굽기 완료',
    '화분 물 주기 완료',
  ]);
});

test('완료한 줄을 다시 누르면 되돌아온다', () => {
  const checked = draw(five).press('책 반납 완료');
  expect(draw(checked).press('책 반납 되돌리기')).toEqual(five);
});

test('다른 할 일을 완료하면 앞서 완료한 줄이 빠지고 다음 할 일이 올라온다', () => {
  const once = draw(five).press('우유 사기 완료');
  const twice = draw(once).press('책 반납 완료');
  const { texts, crossed } = draw(twice);
  expect(twice.done).toEqual(['a', 'b']);
  expect(texts).toEqual(['5', '남은 할 일', '책 반납', '빵 굽기', '화분 물 주기', '세탁소 들르기']);
  expect(crossed).toEqual(['책 반납']);
});

test('위젯 저장소가 담지 못하는 빈 값(null)을 넣지 않는다', () => {
  // iOS의 UserDefaults는 null이 하나라도 있으면 앱을 종료시킨다.
  const storable = (v: unknown): boolean =>
    v != null && (typeof v !== 'object' || Object.values(v).every(storable));
  const checked = draw(five).press('책 반납 완료');
  expect(storable(jest.mocked(createWidget).mock.calls[0][2])).toBe(true);
  expect(storable(checked)).toBe(true);
  expect(storable(draw(checked).press('책 반납 되돌리기'))).toBe(true);
});

test('남은 할 일이 없으면 숫자 대신 안내를 보여 준다', () => {
  const none: TodoWidgetProps = { items: [], total: 0, done: [], last: '' };
  expect(draw(none).texts).toEqual(['남은 할 일이 없어요']);
  expect(draw(none).all.some((n) => n.type === 'Link')).toBe(true);
  expect(draw(none, 'systemSmall').texts).toEqual(['남은 할 일이 없어요']);
});

test('안내와 추가 버튼은 같은 열에 있다', () => {
  const { all } = draw({ items: [], total: 0, done: [], last: '' });
  const columns = all.filter((n) => n.type === 'VStack');
  expect(columns).toHaveLength(1);
  const types = nodes(columns[0]!.props.children as ReactNode).map((n) => n.type);
  expect(types).toEqual(expect.arrayContaining(['Text', 'Link']));
});

test('마지막 하나를 완료해도 그 줄은 남아 되돌릴 수 있다', () => {
  const one: TodoWidgetProps = { ...five, items: five.items.slice(1, 2), total: 1 };
  const { texts, buttons } = draw(draw(one).press('책 반납 완료'));
  expect(texts).toEqual(['0', '남은 할 일', '책 반납']);
  expect(buttons).toEqual(['책 반납 되돌리기']);
});

test('앱을 새 버전으로 바꾼 직후의 옛 기록도 그릴 수 있다', () => {
  const old = { items: ['우유 사기'], total: 1 } as unknown as TodoWidgetProps;
  expect(() => draw(old)).not.toThrow();
});
