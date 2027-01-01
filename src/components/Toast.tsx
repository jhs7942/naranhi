import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, shadows, text } from '@/theme/tokens';
import { Icon } from './ui';

/** 토스트가 떠 있는 시간. 피그마 프로토타입과 같은 2초 */
const VISIBLE_MS = 2_000;

/** 커플 연결 화면 아래 버튼 두 개의 높이. 토스트가 버튼을 가리지 않게 그 위에 띄운다 */
const CONNECT_FOOTER = 154;

/** 온보딩 아래 로그인 버튼 부분의 높이 */
const LOGIN_FOOTER = 190;

/** '보고 싶어'를 전한 뒤 글자색 */
const HEART_TEXT = '#be8d81';

/** heart: 하트가 있는 흰 토스트 (알림 4 · 보고 싶어 전함) */
type ToastKind = 'plain' | 'heart';

/** 아직 만들지 않은 기능을 눌렀을 때 쓰는 공통 문구 */
export const NOT_READY = '아직 준비 중이에요';

const ToastContext = createContext<((message: string, kind?: ToastKind) => void) | null>(null);

/** 앱 전체에서 쓰는 짧은 안내. 화면 아래 탭 바(연결 화면은 버튼) 바로 위에 한 번에 하나만 뜬다 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const below = pathname.startsWith('/connect/') ? CONNECT_FOOTER : pathname === '/login' ? LOGIN_FOOTER : layout.tabBarHeight;
  // 홈은 탭 바가 떠 있어 다른 탭보다 높다
  const bottom = pathname === '/' ? Math.max(insets.bottom, layout.noteBarGap) + layout.noteBarHeight : insets.bottom + below;
  const [toast, setToast] = useState<{ message: string; kind: ToastKind } | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((message: string, kind: ToastKind = 'plain') => {
    // 이미 떠 있으면 새 문구로 바꾸고 시간을 다시 센다
    clearTimeout(timer.current);
    setToast({ message, kind });
    timer.current = setTimeout(() => setToast(undefined), VISIBLE_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        // 토스트가 떠 있어도 아래 화면을 누를 수 있게 터치를 통과시킨다
        <View style={[styles.wrap, { bottom: bottom + 16 }]}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, toast.kind === 'heart' && [styles.heart, shadows.card]]}>
            {toast.kind === 'heart' ? <Icon name="heartFilled" size={14} /> : null}
            <Text style={text('regular', 13, 18, toast.kind === 'heart' ? HEART_TEXT : colors.white, { textAlign: 'center' })}>{toast.message}</Text>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

/** const toast = useToast(); toast('문구') */
export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <ToastProvider>');
  return show;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center', pointerEvents: 'none' },
  toast: { minWidth: 260, maxWidth: '100%', minHeight: 45, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, backgroundColor: colors.ink },
  heart: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white },
});
