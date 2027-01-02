import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Waiting } from '@/components/Waiting';
import { BottomPanel, PanelButton } from '@/components/BottomPanel';
import { ConfirmPanel } from '@/components/ConfirmPanel';
import type { IconName } from '@/components/icons';
import { MonthCalendar } from '@/components/MonthCalendar';
import { Screen } from '@/components/paper';
import { LOGIN_NAMES, LoginAccounts } from '@/components/settings/LoginAccounts';
import { NOT_READY, useToast } from '@/components/Toast';
import { Icon, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey } from '@/data/types';
import { dayCount, fmt, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 설정 1 · 메인 */
export default function SettingsScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const { signOut, isGuest, status, logins } = useAuth();
  const { data, error, reload, refresh } = useQuery(async (r) => {
    const [couple, notify, photoAccess] = await Promise.all([r.couple.getCouple(), r.settings.getNotify(), ImagePicker.getMediaLibraryPermissionsAsync().catch(() => undefined)]);
    return { couple, notify, photoAllowed: photoAccess?.granted ?? false };
  });
  useFocusEffect(useCallback(() => reload(), [reload]));
  /** 고르는 중인 연애 시작일. undefined면 창이 닫혀 있다 */
  const [startDate, setStartDate] = useState<DateKey | undefined>(undefined);
  const [leaving, setLeaving] = useState(false);
  const [showLogins, setShowLogins] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!data) return <Screen>{error ? <><ScreenHeader title="설정" /><Waiting failed="설정을 불러오지 못했어요" onRetry={refresh} /></> : null}</Screen>;
  const { couple, notify, photoAllowed } = data;
  const me = couple.members.find((m) => m.id === couple.meId);
  const partner = couple.members.find((m) => m.id !== couple.meId);
  const dayNo = dayCount(couple.startDate, today());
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
    <Screen>
      <ScreenHeader title="설정" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <View style={styles.names}>
          <Text numberOfLines={1} style={text('bold', 22, 31, colors.text, { flexShrink: 1, letterSpacing: -0.4 })}>{[partner?.name, me?.name].filter(Boolean).join(', ')}</Text>
          {dayNo !== undefined && dayNo > 0 ? <Text style={text('regular', 14, 21, colors.text2)}>{dayNo}일째</Text> : null}
        </View>

        <View style={[styles.group, { marginTop: 20 }]}>
          <Row icon="person" label="내 프로필" value={me?.name} onPress={() => router.push('/settings/profile')} />
          <Row icon="heartOutline" label="상대 프로필" value={partner?.name ?? '연결하기'} onPress={() => router.push(partner ? '/settings/partner' : '/connect/invite')} />
          <Row icon="noteSchedule" label="연애 시작일" value={couple.startDate ? fmt.dotFull(couple.startDate) : '정하기'} onPress={() => setStartDate(couple.startDate ?? today())} />
        </View>
        <View style={styles.group}>
          <Row icon="noteBell" label="알림" value={notifyLabel} onPress={() => router.push('/settings/notify')} />
          <Row icon="noteAlbum" label="사진 접근" value={photoAllowed ? '허용됨' : '설정 열기'} onPress={openPhotoSettings} />
          {/* TODO(9단계): 홈 화면 위젯 */}
          <Row icon="widget" label="홈 화면 위젯" onPress={() => toast(NOT_READY)} />
        </View>
        <View style={styles.group}>
          <Row icon="download" label="내 기록 내보내기" onPress={() => router.push('/settings/export')} />
          <Row icon="linkInput" label="로그인 계정" value={logins.map((service) => LOGIN_NAMES[service]).join(', ') || '연결하기'} onPress={() => setShowLogins(true)} />
          <Row icon="logout" label="로그아웃" onPress={() => setLeaving(true)} />
        </View>
        <View style={styles.group}>
          {partner ? <Row icon="unlink" label="커플 연결 해제" note="계정은 남고, 함께 쓰던 공간만 닫아요" onPress={() => router.push('/settings/disconnect')} /> : null}
          <Row icon="trashRed" label="계정 삭제" note="한 달 동안 보관한 뒤 모두 지워요" danger onPress={() => router.push('/settings/delete')} />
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
          <PanelButton label="이 날짜로 할게요" busy={busy} onPress={saveStart} />
        </View>
      </BottomPanel>
      <LoginAccounts visible={showLogins} onClose={() => setShowLogins(false)} />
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
    </Screen>
  );
}

function Row({ icon, label, value, note, danger, onPress }: { icon: IconName; label: string; value?: string; note?: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceAlt }]}>
      <Icon name={icon} size={20} tint={danger ? colors.dangerText : colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={text('medium', 15, 22, danger ? colors.dangerText : colors.text)}>{label}</Text>
        {note ? <Text style={text('regular', 12.5, 18, colors.gray)}>{note}</Text> : null}
      </View>
      {value ? (
        <Text numberOfLines={1} style={text('regular', 13, 19, colors.text2, { maxWidth: '45%' })}>
          {value}
        </Text>
      ) : null}
      <Icon name="chevronRight16" size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  names: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingTop: 12, paddingHorizontal: 6 },
  group: { marginTop: 13, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  policyLinks: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 10 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8, paddingHorizontal: 18 },
});
