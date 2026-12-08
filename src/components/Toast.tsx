import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, text } from '@/theme/tokens';

/** 토스트가 떠 있는 시간. 피그마 프로토타입과 같은 2초 */
const VISIBLE_MS = 2_000;

/** 커플 연결 화면 아래 버튼 두 개의 높이. 토스트가 버튼을 가리지 않게 그 위에 띄운다 */
const CONNECT_FOOTER = 154;

/** 아직 만들지 않은 기능을 눌렀을 때 쓰는 공통 문구 */
export const NOT_READY = '아직 준비 중이에요';

const ToastContext = createContext<((message: string) => void) | null>(null);

/** 앱 전체에서 쓰는 짧은 안내. 화면 아래 탭 바(연결 화면은 버튼) 바로 위에 한 번에 하나만 뜬다 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const below = usePathname().startsWith('/connect/') ? CONNECT_FOOTER : layout.tabBarHeight;
  const [message, setMessage] = useState<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((next: string) => {
    // 이미 떠 있으면 새 문구로 바꾸고 시간을 다시 센다
    clearTimeout(timer.current);
    setMessage(next);
    timer.current = setTimeout(() => setMessage(undefined), VISIBLE_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        // 토스트가 떠 있어도 아래 화면을 누를 수 있게 터치를 통과시킨다
        <View style={[styles.wrap, { bottom: insets.bottom + below + 16 }]}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.toast}>
            <Text style={text('regular', 13, 18, colors.white, { textAlign: 'center' })}>{message}</Text>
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
});
