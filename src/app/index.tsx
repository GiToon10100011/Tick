import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { IconButton } from '@/ui/IconButton';
import { KeyHint } from '@/ui/KeyHint';

/** 임시 견본. Task 6에서 홈으로 바뀐다. */
export default function Sample() {
  const insets = useSafeAreaInsets();
  const [chip, setChip] = useState('전체');
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + space[24] }]}>
      <AppText role="headingLg">서울 올라갔을 때</AppText>
      <AppText role="heading">전체</AppText>
      <AppText role="headingSm">여권 사진 찾기</AppText>
      <AppText role="subheading">을지로 카페 이름 적어 두기</AppText>
      <AppText role="body">할 일과 메모를 한곳에 모아 봅니다.</AppText>
      <AppText role="ui">할 일 추가</AppText>
      <AppText role="caption">4월 7일</AppText>
      <View style={styles.row}>
        {['전체', '서울 올라갔을 때'].map((c) => (
          <Chip key={c} label={c} selected={c === chip} onPress={() => setChip(c)} />
        ))}
      </View>
      <View style={styles.row}>
        <IconButton icon="search" label="카테고리 이동" onPress={() => {}} />
        <IconButton icon="more-horizontal" label="더 보기" onPress={() => {}} />
        <IconButton icon="arrow-up" label="추가" onPress={() => {}} filled />
      </View>
      <View style={styles.row}>
        <Button label="로그인" variant="primary" onPress={() => {}} />
        <Button label="가입" variant="ghost" onPress={() => {}} />
        <Button label="비활성" variant="primary" onPress={() => {}} disabled />
      </View>
      <View style={styles.row}>
        <KeyHint keys="⌘ /" />
        <KeyHint keys="Ctrl K" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[16], padding: space[24] },
  row: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
