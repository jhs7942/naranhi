import type { NativeIntent } from 'expo-router';

/**
 * 앱이 켜져 있을 때 들어온 로그인 결과 주소(naranhi://login)로는 화면을 옮기지 않는다.
 * 결과는 로그인 창을 연 쪽(AuthProvider)이 받는다. 설정에서 로그인 계정을 연결한 뒤에도 설정에 그대로 있게 한다
 */
export const redirectSystemPath: NativeIntent['redirectSystemPath'] = ({ path, initial }) => (!initial && /^[a-z][\w+.-]*:\/{2,3}login(?:[/?#]|$)/i.test(path) ? null : path);
