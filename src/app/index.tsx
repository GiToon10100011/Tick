import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoginNotice } from '@/auth/LoginNotice';
import { requestSignOut } from '@/auth/requestSignOut';
import { useData } from '@/data/dataStore';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';

/** 임시 목록. 로그인과 동기화를 확인하는 데 쓰고 Task 9에서 홈으로 바뀐다. */
export default function Home() {
  const insets = useSafeAreaInsets();
  const items = useData((s) => s.view.items);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  function add() {
    if (!text.trim()) return;
    useData.getState().addItem({ text: text.trim(), kind: 'todo', category_id: null });
    setText('');
  }

  async function signOut() {
    setError(null);
    try {
      await requestSignOut();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.page, { paddingTop: insets.top + space[24] }]}
    >
      <AppText role="heading" accessibilityRole="header">
        전체
      </AppText>
      <LoginNotice />
      <TextField label="새 할 일" value={text} onChangeText={setText} onSubmitEditing={add} />
      <Button variant="primary" label="추가" onPress={add} />
      <View style={styles.list}>
        {items
          .filter((item) => !item.is_archived)
          .map((item) => (
            <AppText key={item.id} role="body">
              {item.text}
            </AppText>
          ))}
      </View>
      {error !== null && (
        <AppText role="ui" color="title" accessibilityRole="alert">
          {error}
        </AppText>
      )}
      <Button variant="ghost" label="로그아웃" onPress={() => void signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[16], padding: space[24] },
  list: { gap: space[12] },
});
