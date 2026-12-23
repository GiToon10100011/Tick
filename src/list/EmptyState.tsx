import { StyleSheet } from 'react-native';

import type { Filter } from '@/compose/composeRules';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

const MESSAGES: Record<Filter, string> = {
  all: '할 일이나 메모를 남겨 보세요',
  todo: '남은 할 일이 없어요',
  memo: '아직 메모가 없어요',
};

export function EmptyState({ filter }: { filter: Filter }) {
  return (
    <AppText role="body" color="secondary" style={styles.text}>
      {MESSAGES[filter]}
    </AppText>
  );
}

const styles = StyleSheet.create({
  text: { padding: space[24] },
});
