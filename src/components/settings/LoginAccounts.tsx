import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth, type LoginService } from '@/auth/AuthProvider';
import { BottomPanel } from '@/components/BottomPanel';
import { colors, text } from '@/theme/tokens';

export const LOGIN_NAMES: Record<LoginService, string> = { kakao: '카카오', naver: '네이버', google: '구글', apple: '애플' };

/** 애플 로그인 창은 아이폰에만 있다. 다른 기기에서는 이미 연결했을 때만 보여 준다 */
const CAN_LINK: LoginService[] = Platform.OS === 'ios' ? ['kakao', 'naver', 'google', 'apple'] : ['kakao', 'naver', 'google'];

/** 설정 · 로그인 계정. 여러 서비스를 연결해 두면 어느 것으로 로그인해도 같은 기록이 열린다 */
export function LoginAccounts({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { logins, linkLogin, status } = useAuth();
  /** 로그인 창이 열려 있는 서비스 */
  const [busy, setBusy] = useState<LoginService | undefined>(undefined);
  /** 연결하지 못한 이유. 알림 띠는 이 창 뒤에 가려져서 창 안에 적는다 */
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const services = (Object.keys(LOGIN_NAMES) as LoginService[]).filter((service) => CAN_LINK.includes(service) || logins.includes(service));

  const link = async (service: LoginService) => {
    const name = LOGIN_NAMES[service];
    if (status === 'mock') return setProblem('예시 데이터 모드에서는 연결하지 않아요.');
    setProblem(undefined);
    setBusy(service);
    try {
      if ((await linkLogin(service)) === 'taken') setProblem(`이 ${name} 계정으로 만든 나란히 계정이 따로 있어서 연결하지 못했어요.`);
    } catch (e) {
      if (__DEV__) console.warn(`${name} 연결 실패`, e);
      setProblem(`${name} 계정을 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.`);
    } finally {
      setBusy(undefined);
    }
  };
  const close = () => {
    setProblem(undefined);
    onClose();
  };

  return (
    <BottomPanel visible={visible} title="로그인 계정" message="어느 쪽으로 로그인해도 같은 기록이 열려요." onClose={close}>
      {services.map((service) => {
        const linked = logins.includes(service);
        return (
          <Pressable
            key={service}
            accessibilityRole="button"
            accessibilityLabel={`${LOGIN_NAMES[service]} ${linked ? '연결됨' : '연결하기'}`}
            accessibilityState={{ disabled: linked || !!busy, busy: busy === service }}
            disabled={linked || !!busy}
            onPress={() => link(service)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
            <Text style={text('medium', 15, 22)}>{LOGIN_NAMES[service]}</Text>
            <Text style={text(linked ? 'regular' : 'bold', 13, 20, linked ? colors.text2 : colors.orange)}>{linked ? '연결됨' : busy === service ? '연결하는 중' : '연결하기'}</Text>
          </Pressable>
        );
      })}
      <View accessibilityLiveRegion="polite">{problem ? <Text style={text('regular', 13, 20, colors.dangerText, { paddingTop: 12 })}>{problem}</Text> : null}</View>
    </BottomPanel>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border },
});
