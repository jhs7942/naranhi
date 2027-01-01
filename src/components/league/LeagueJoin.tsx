import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PanelButton } from '@/components/BottomPanel';
import { LeagueTicket } from '@/components/league/LeagueTicket';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { useRepositories } from '@/data/DataProvider';
import type { LeagueDivision } from '@/data/types';
import { DIVISION_LABEL } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

const DIVISIONS: LeagueDivision[] = ['girlfriend', 'boyfriend'];

/** L2 리그 · 참가하기 */
export function LeagueJoin({ onJoined }: { onJoined: () => Promise<void> }) {
  const repos = useRepositories();
  const toast = useToast();
  const [division, setDivision] = useState<LeagueDivision>();
  const [nickname, setNickname] = useState<string>();
  const [drawFailed, setDrawFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    repos.league.drawNickname().then((n) => alive && setNickname((current) => current ?? n)).catch(() => alive && setDrawFailed(true));
    return () => {
      alive = false;
    };
  }, [repos]);

  const draw = async () => {
    setBusy(true);
    try {
      setNickname(await repos.league.drawNickname());
    } catch {
      toast('별명을 뽑지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  const join = async () => {
    if (!division || !nickname) return;
    setBusy(true);
    try {
      await repos.league.join(division, nickname);
      await onJoined();
    } catch {
      toast('참가하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('bold', 24, 34, colors.ink, { letterSpacing: -0.5 })}>{'한 주 동안 남긴 만큼\n올라가요'}</Text>
        <Text style={text('regular', 14, 22, colors.text2, { paddingTop: 10 })}>{'매주 월요일에 새로 시작해요.\n누구나 브론즈부터예요.'}</Text>
        <View style={styles.ticket}>
          <LeagueTicket tier={0} />
        </View>

        <Text style={styles.label}>함께 겨룰 리그</Text>
        <View accessibilityRole="radiogroup" style={styles.divisions}>
          {DIVISIONS.map((d) => (
            <Pressable key={d} accessibilityRole="radio" accessibilityState={{ checked: d === division }} onPress={() => setDivision(d)} style={[styles.division, d === division && styles.divisionOn]}>
              <Text style={text(d === division ? 'bold' : 'regular', 16, 23)}>{DIVISION_LABEL[d]}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>리그에서 쓸 별명</Text>
        <View style={styles.nickname}>
          {nickname || !drawFailed ? (
            <Text style={text('bold', 18, 26, colors.ink, { flex: 1 })}>{nickname ?? ' '}</Text>
          ) : (
            <Text style={text('regular', 13, 19, colors.warn, { flex: 1 })}>별명을 뽑지 못했어요. 다시 뽑기를 눌러 주세요.</Text>
          )}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={draw} hitSlop={8} style={styles.draw}>
            <Icon name="refresh" size={15} />
            <Text style={text('medium', 13, 19, colors.text2)}>다시 뽑기</Text>
          </Pressable>
        </View>

        <View style={styles.privacy}>
          <PrivacyRow label="다른 사람에게 보여요" value="별명, 점수, 등급" />
          <PrivacyRow label="아무에게도 안 보여요" value="일기, 사진, 이름, 상대" />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PanelButton label="리그 참가하기" disabled={busy || !division || !nickname} onPress={join} />
      </View>
    </>
  );
}

function PrivacyRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.privacyRow}>
      <Text style={text('medium', 13, 19, colors.ink, { width: 140 })}>{label}</Text>
      <Text style={text('regular', 13, 19, colors.text2, { flex: 1 })}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  ticket: { alignItems: 'center', paddingTop: 28 },
  label: text('medium', 13, 19, colors.gray, { paddingTop: 28, paddingBottom: 8 }),
  divisions: { flexDirection: 'row', gap: 10 },
  division: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1.5, borderColor: colors.border },
  divisionOn: { borderColor: colors.ink },
  nickname: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.surface },
  draw: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 },
  privacy: { paddingTop: 24 },
  privacyRow: { flexDirection: 'row', paddingVertical: 6 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
});
