import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { SortOrder } from '@/data/selectors';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { OptionRow } from '@/ui/OptionRow';
import { Sheet } from '@/ui/Sheet';

const SORTS: { sort: SortOrder; label: string }[] = [
  { sort: 'dateAsc', label: '날짜 오름차순' },
  { sort: 'dateDesc', label: '날짜 내림차순' },
  { sort: 'nameAsc', label: '이름순' },
];

type Props = {
  visible: boolean;
  title: string;
  value: SortOrder;
  onChange: (sort: SortOrder) => void;
  onClose: () => void;
  /** 정렬 아래에 함께 보여 줄 다른 메뉴. */
  children?: ReactNode;
};

export function SortMenu({ visible, title, value, onChange, onClose, children }: Props) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <View style={styles.group}>
        {/* 정렬만 있는 시트는 제목이 이미 정렬이다. */}
        {children !== undefined && <AppText role="ui">정렬</AppText>}
        <View style={styles.rows}>
          {SORTS.map(({ sort, label }) => (
            <OptionRow
              key={sort}
              label={label}
              selected={sort === value}
              onPress={() => {
                onChange(sort);
                onClose();
              }}
            />
          ))}
        </View>
      </View>
      {children !== undefined && <View style={styles.rows}>{children}</View>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[8] },
  // 줄의 글자가 제목과 같은 자리에서 시작하도록 줄의 안쪽 여백만큼 당긴다.
  rows: { gap: space[4], marginHorizontal: -space[12] },
});
