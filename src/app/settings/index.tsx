import { Image, type ImageSource } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { BottomPanel, PanelButton } from '@/components/BottomPanel';
import { ConfirmPanel } from '@/components/ConfirmPanel';
import { MonthCalendar } from '@/components/connect/MonthCalendar';
import { NOT_READY, useToast } from '@/components/Toast';
import { Icon, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey } from '@/data/types';
import { parse, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

const icons = {
  me: require('@/assets/figma/set-me.png'),
  partner: require('@/assets/figma/set-partner.png'),
  start: require('@/assets/figma/set-start.png'),
  bell: require('@/assets/figma/set-bell.png'),
  photo: require('@/assets/figma/set-photo.png'),
  widget: require('@/assets/figma/set-widget.png'),
  export: require('@/assets/figma/set-export.png'),
  logout: require('@/assets/figma/set-logout.png'),
  unlink: require('@/assets/figma/set-unlink.png'),
  delete: require('@/assets/figma/set-delete.png'),
};

/** 2025.3.15 */
const dotDate = (k: DateKey) => `${parse(k).getFullYear()}.${parse(k).getMonth() + 1}.${parse(k).getDate()}`;

/** 설정 1 · 메인 */
export default function SettingsScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const { signOut, isGuest, status } = useAuth();
  const { data, reload } = useQuery(async (r) => {
    const [couple, notify, photoAccess] = await Promise.all([r.couple.getCouple(), r.settings.getNotify(), ImagePicker.getMediaLibraryPermissionsAsync().catch(() => undefined)]);
    return { couple, notify, photoAllowed: photoAccess?.granted ?? false };
  });
  useFocusEffect(useCallback(() => reload(), [reload]));
  /** 고르는 중인 연애 시작일. undefined면 창이 닫혀 있다 */
  const [startDate, setStartDate] = useState<DateKey | undefined>(undefined);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { couple, notify, photoAllowed } = data;
  const me = couple.members.find((m) => m.id === couple.meId);
  const partner = couple.members.find((m) => m.id !== couple.meId);
  const onCount = Object.values(notify).filter(Boolean).length;
  const notifyLabel = onCount === Object.keys(notify).length ? '모두 켬' : onCount === 0 ? '모두 끔' : `${onCount}개 켬`;

  const saveStart = async () => {
    if (!startDate) return;
    setBusy(true);
    try {
      await repos.couple.setStartDate(startDate);
      setStartDate(undefined);
      reload();
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  /** 휴대폰의 앱 설정을 연다. 웹에는 이 기능이 없어 안내만 한다 */
  const openPhotoSettings = async () => {
    try {
      await Linking.openSettings();
    } catch {
      toast('휴대폰 설정에서 바꿀 수 있어요');
    }
  };
  const logout = async () => {
    setBusy(true);
    try {
      await signOut();
      setLeaving(false);
      // 목업에는 계정이 없다. 시작 화면만 보여 준다
      if (status === 'mock') router.push('/login');
    } catch {
      setLeaving(false);
      toast('로그아웃하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="설정" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <View style={styles.names}>
          <Text style={text('bold', 20, 28)}>{partner?.name ?? me?.name}</Text>
          {partner ? (
            <>
              <Icon name="heartFilled" size={16} />
              <Text style={text('bold', 20, 28)}>{me?.name}</Text>
            </>
          ) : null}
        </View>
        {couple.startDate ? <Text style={text('regular', 13.5, 19, colors.text2, { textAlign: 'center', paddingTop: 6 })}>{dotDate(couple.startDate)}부터</Text> : null}

        <View style={[styles.group, { marginTop: 26 }]}>
          <Row icon={icons.me} label="내 프로필" value={me?.name} onPress={() => router.push('/settings/profile')} />
          <Row icon={icons.partner} label="상대 프로필" value={partner?.name ?? '연결하기'} onPress={() => router.push(partner ? '/settings/partner' : '/connect/invite')} />
          <Row icon={icons.start} label="연애 시작일" value={couple.startDate ? dotDate(couple.startDate) : '정하기'} onPress={() => setStartDate(couple.startDate ?? today())} />
        </View>
        <View style={styles.group}>
          <Row icon={icons.bell} label="알림" value={notifyLabel} onPress={() => router.push('/settings/notify')} />
          <Row icon={icons.photo} label="사진 접근" value={photoAllowed ? '허용됨' : '설정 열기'} onPress={openPhotoSettings} />
          {/* TODO(9단계): 홈 화면 위젯 */}
          <Row icon={icons.widget} label="홈 화면 위젯" onPress={() => toast(NOT_READY)} />
        </View>
        <View style={styles.group}>
          <Row icon={icons.export} label="데이터 내보내기" onPress={() => router.push('/settings/export')} />
          <Row icon={icons.logout} label="로그아웃" onPress={() => setLeaving(true)} />
        </View>
        <View style={styles.group}>
          {partner ? <Row icon={icons.unlink} label="커플 연결 해제" note="계정은 남고, 함께 쓰던 공간만 닫아요" onPress={() => router.push('/settings/disconnect')} /> : null}
          <Row icon={icons.delete} label="계정 삭제" note="한 달 동안 보관한 뒤 모두 지워요" danger onPress={() => router.push('/settings/delete')} />
        </View>
        <Text style={text('regular', 12, 19, colors.gray, { textAlign: 'center', paddingTop: 14 })}>연결된 두 사람 외에는 누구도 기록을 볼 수 없어요</Text>
        {/* 이용약관·개인정보 처리방침. 설정 맨 아래 작은 글자 링크로 나란히 둔다 */}
        <View style={styles.policyLinks}>
          <Text accessibilityRole="link" onPress={() => router.push('/terms')} style={text('regular', 12, 19, colors.gray, { textDecorationLine: 'underline' })}>
            이용약관
          </Text>
          <Text accessibilityRole="link" onPress={() => router.push('/privacy')} style={text('regular', 12, 19, colors.gray, { textDecorationLine: 'underline' })}>
            개인정보 처리방침
          </Text>
        </View>
      </ScrollView>

      <BottomPanel visible={!!startDate} title="연애 시작일" message={partner ? '바꾸면 둘의 화면에 함께 반영돼요.' : undefined} onClose={() => setStartDate(undefined)}>
        {startDate ? <MonthCalendar value={startDate} max={today()} onChange={setStartDate} /> : null}
        <View style={{ paddingTop: 16 }}>
          <PanelButton label="이 날짜로 할게요" disabled={busy} onPress={saveStart} />
        </View>
      </BottomPanel>
      <ConfirmPanel
        visible={leaving}
        title="로그아웃할까요?"
        // 임시 계정은 다시 들어올 방법이 없다
        message={isGuest ? '로그인 없이 시작한 계정이라, 로그아웃하면 이 기록으로 다시 들어올 수 없어요.' : '기록은 그대로 남고, 다시 로그인하면 이어서 쓸 수 있어요.'}
        confirmLabel="로그아웃"
        busy={busy}
        onConfirm={logout}
        onClose={() => setLeaving(false)}
      />
    </SafeAreaView>
  );
}

function Row({ icon, label, value, note, danger, onPress }: { icon: ImageSource; label: string; value?: string; note?: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceAlt }]}>
      <Image source={icon} style={{ width: 22, height: 22 }} contentFit="contain" />
      <View style={{ flex: 1 }}>
        <Text style={text('regular', 16, 23, danger ? colors.danger : colors.ink)}>{label}</Text>
        {note ? <Text style={text('regular', 12.5, 18, colors.gray)}>{note}</Text> : null}
      </View>
      {value ? (
        <Text numberOfLines={1} style={text('regular', 15, 21, colors.gray, { maxWidth: '45%' })}>
          {value}
        </Text>
      ) : null}
      <Icon name="chevronRight16" size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  names: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 12 },
  group: { marginTop: 14, borderRadius: 16, backgroundColor: colors.surface, overflow: 'hidden' },
  policyLinks: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 10 },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7, paddingHorizontal: 14 },
});
