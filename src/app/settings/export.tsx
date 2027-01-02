import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PaperCard, Screen } from '@/components/paper';
import { PrimaryButton } from '@/components/connect/ConnectLayout';
import { useToast } from '@/components/Toast';
import { ScreenHeader } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import { fmt, today } from '@/lib/date';
import { exportPdf, exportZip, type ExportedFile } from '@/lib/exportRecords';
import { withParticle } from '@/lib/korean';
import { colors, text } from '@/theme/tokens';

type Format = 'pdf' | 'zip';
const FORMATS: { key: Format; label: string; note: string }[] = [
  { key: 'pdf', label: '글과 사진을 함께', note: '날짜별로 읽을 수 있는 PDF' },
  { key: 'zip', label: '사진만', note: '사진을 모은 ZIP 파일' },
];

/** 설정 5 · 내 기록 내보내기, 설정 6 · 내보내기 완료 */
export default function ExportScreen() {
  const toast = useToast();
  const { data } = useQuery(async (r) => {
    const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntries(), r.photos.listPhotos()]);
    return {
      me: couple.members.find((m) => m.id === couple.meId),
      partner: couple.members.find((m) => m.id !== couple.meId),
      entries: entries.filter((e) => e.authorId === couple.meId),
      photos: photos.filter((p) => p.uploadedBy === couple.meId),
    };
  });
  const [format, setFormat] = useState<Format>('pdf');
  /** 준비한 비율 0~1. undefined면 준비 중이 아니다 */
  const [progress, setProgress] = useState<number | undefined>(undefined);
  const [file, setFile] = useState<ExportedFile | undefined>(undefined);

  if (!data) return <Screen />;
  const { me, partner, entries, photos } = data;
  const amount = `일기 ${entries.length}개와 사진 ${photos.length}장`;
  const empty = format === 'pdf' ? entries.length + photos.length === 0 : photos.length === 0;

  const prepare = async () => {
    if (Platform.OS === 'web') {
      toast('휴대폰 앱에서 준비할 수 있어요');
      return;
    }
    setProgress(0);
    try {
      const name = me?.name ?? '나';
      setFile(await (format === 'pdf' ? exportPdf(name, entries, photos, setProgress) : exportZip(name, photos, setProgress)));
    } catch {
      toast('파일을 준비하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setProgress(undefined);
    }
  };
  const save = async () => {
    if (!file) return;
    try {
      // 공유 창에서 '파일에 저장'이나 드라이브 등 원하는 곳을 고른다
      await Sharing.shareAsync(file.uri, { mimeType: file.mimeType, UTI: file.uti, dialogTitle: file.name });
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  if (file) {
    return (
      <Screen>
        <ScreenHeader title="내 기록 내보내기" />
        <ScrollView contentContainerStyle={styles.done}>
          <Text style={text('bold', 28, 39, colors.text, { letterSpacing: -0.8, paddingTop: 4 })}>파일이 준비됐어요</Text>
          <Text style={text('regular', 13, 23, colors.gray, { textAlign: 'center', paddingTop: 13 })}>{'이 파일은 기기에 저장해두고\n보고 싶을 때 꺼내보세요.'}</Text>
          <View style={{ width: '82%', marginTop: 64 }}>
            <PaperCard style={styles.file}>
              <Text style={text('medium', 15, 23, colors.ink, { textAlign: 'center' })}>{file.name}</Text>
              <Text style={text('regular', 12, 18, colors.inkSoft)}>{format === 'pdf' ? amount : `사진 ${photos.length}장`}</Text>
              <Text style={text('mono', 10.5, 16, colors.inkSoft)}>{fmt.fullDay(today())}에 준비한 파일</Text>
            </PaperCard>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <PrimaryButton label="기기에 저장하기" onPress={save} />
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.textButton}>
            <Text style={text('regular', 12, 22, colors.gray)}>설정으로 돌아가기</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title="내 기록 내보내기" />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('regular', 14, 23, colors.gray)}>{'내가 쓴 글과 올린 사진을\n파일로 받아둘 수 있어요.'}</Text>
        <Text style={text('bold', 18, 26, colors.text, { paddingTop: 20 })}>{amount}</Text>
        <View accessibilityRole="radiogroup" style={{ gap: 12, paddingTop: 28 }}>
          {FORMATS.map((f) => {
            const selected = f.key === format;
            return (
              <Pressable key={f.key} accessibilityRole="radio" accessibilityState={{ selected }} disabled={progress !== undefined} onPress={() => setFormat(f.key)} style={[styles.option, selected && styles.optionOn]}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={text('medium', 15, 22)}>{f.label}</Text>
                  <Text style={text('regular', 12, 18, colors.gray)}>{f.note}</Text>
                </View>
                <View style={[styles.radio, selected && { borderWidth: 6, borderColor: colors.orange, backgroundColor: colors.white }]} />
              </Pressable>
            );
          })}
        </View>
        {partner ? <Text style={text('regular', 11, 23, colors.gray, { paddingTop: 14 })}>{withParticle(partner.name, '가')} 남긴 글과 사진은 포함되지 않아요.</Text> : null}
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={progress === undefined ? '파일로 준비하기' : `준비하고 있어요 ${Math.round(progress * 100)}%`} disabled={progress !== undefined || empty} onPress={prepare} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 },
  file: { alignItems: 'center', gap: 6, paddingVertical: 34, paddingHorizontal: 20 },
  option: { minHeight: 78, flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: 'rgba(255,255,255,0.04)' },
  optionOn: { borderColor: colors.text, backgroundColor: 'rgba(255,255,255,0.1)' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.2, borderColor: colors.checkbox },
  done: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 44, paddingBottom: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20 },
  textButton: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
