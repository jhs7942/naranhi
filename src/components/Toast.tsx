import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, shadows, text } from '@/theme/tokens';

/** 알림 띠가 떠 있는 시간. 실패는 읽고 다시 할 수 있게 조금 더 둔다 */
const VISIBLE_MS = 2_400;
const FAILED_MS = 4_500;

/** 앱의 실패 문구는 모두 '못했어요'로 적는다. 빨간 점을 찍어 구분한다 */
const isFailure = (message: string) => message.includes('못했어요');

/** 아직 만들지 않은 기능을 눌렀을 때 쓰는 공통 문구 */
export const NOT_READY = '아직 준비 중이에요';

const ToastContext = createContext<((message: string) => void) | null>(null);

/** 앱 전체에서 쓰는 짧은 안내. 화면 위쪽에 한 번에 하나만 뜬다 (피그마 '공용 상태 부품'의 알림 띠) */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ message: string } | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((message: string) => {
    // 이미 떠 있으면 새 문구로 바꾸고 시간을 다시 센다
    clearTimeout(timer.current);
    setToast({ message });
    timer.current = setTimeout(() => setToast(undefined), isFailure(message) ? FAILED_MS : VISIBLE_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  // 첫 문장은 굵게, 이어지는 안내는 아랫줄에 적는다
  const [title, ...rest] = toast?.message.split(/(?<=\.) /) ?? [];

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        // 토스트가 떠 있어도 아래 화면을 누를 수 있게 터치를 통과시킨다
        <View style={[styles.wrap, { top: insets.top + 8 }]}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, shadows.card]}>
            <View style={[styles.dot, isFailure(toast.message) && { backgroundColor: colors.danger }]} />
            <View style={{ flexShrink: 1 }}>
              <Text style={text('bold', 13.5, 20, colors.ink)}>{title}</Text>
              {rest.length ? <Text style={text('regular', 12.5, 19, colors.inkSoft)}>{rest.join(' ')}</Text> : null}
            </View>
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
  wrap: { position: 'absolute', left: 16, right: 16, pointerEvents: 'none' },
  toast: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.button },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pen },
});
