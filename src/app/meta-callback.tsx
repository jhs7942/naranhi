import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, text } from '@/theme/tokens';

/*
 * Meta(Threads·Instagram) 개발자 앱의 리디렉션 콜백 주소 (웹: /meta-callback).
 * 공식 계정의 답글·댓글을 읽는 토큰을 받을 때, 운영자가 승인하면 Meta가 ?code=... 를 붙여 이 주소로 돌려보낸다.
 * 코드를 서버로 보내거나 저장하지 않고 화면에만 보여 준다. 운영자가 복사해서 토큰으로 바꾼다.
 * 앱 이용자가 쓰는 화면이 아니라서, 앱 안에서는 이 화면으로 가는 길이 없다.
 */

/** Meta는 코드 끝에 '#_'를 붙여 보낸다. 토큰으로 바꿀 때는 빼야 한다 */
function cleanCode(code: string | string[] | undefined): string | undefined {
  const value = Array.isArray(code) ? code[0] : code;
  return value?.replace(/#_$/, '') || undefined;
}

export default function MetaCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const code = cleanCode(params.code);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.page}>
        <Text style={text('bold', 18, 26)}>나란히 · Meta 연결</Text>
        {code ? (
          <>
            <Text style={text('regular', 14, 22, colors.text2)}>승인 코드를 받았어요. 아래 코드를 복사해서 토큰 발급에 쓰세요.</Text>
            <Text selectable style={[text('regular', 13, 20), styles.code]}>
              {code}
            </Text>
            <Text style={text('regular', 12.5, 19, colors.gray)}>코드는 한 시간 안에 한 번만 쓸 수 있어요. 다른 사람에게 보내지 마세요.</Text>
          </>
        ) : (
          <Text style={text('regular', 14, 22, colors.text2)}>
            {params.error ? `승인하지 않았거나 오류가 났어요. (${params.error_description ?? params.error})` : '받은 승인 코드가 없어요. Meta 승인 화면에서 다시 시작해 주세요.'}
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 40, gap: 14 },
  code: { padding: 14, borderRadius: 10, backgroundColor: colors.surface, color: colors.ink },
});
