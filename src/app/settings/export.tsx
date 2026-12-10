import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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

  if (!data) return <SafeAreaView style={styles.screen} />;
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
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="내 기록 보관하기" />
        <ScrollView contentContainerStyle={styles.done}>
          <Image source={require('@/assets/figma/done-mark.png')} style={{ width: 76, height: 76 }} />
          <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8, paddingTop: 26 })}>파일이 준비됐어요</Text>
          <Text style={text('regular', 13, 23, colors.gray, { textAlign: 'center', paddingTop: 13 })}>{'이 파일은 기기에 저장해두고\n보고 싶을 때 꺼내보세요.'}</Text>
          <Text style={text('medium', 14, 24, colors.ink, { textAlign: 'center', paddingTop: 90 })}>{file.name}</Text>
          <Text style={text('regular', 11, 18, colors.gray, { paddingTop: 8 })}>{format === 'pdf' ? amount : `사진 ${photos.length}장`}</Text>
          <Text style={text('regular', 10, 16, colors.checkbox, { paddingTop: 8 })}>{fmt.fullDay(today())}에 준비한 파일</Text>
        </ScrollView>
        <View style={styles.footer}>
          <PrimaryButton label="기기에 저장하기" onPress={save} />
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.textButton}>
            <Text style={text('regular', 12, 22, colors.gray)}>설정으로 돌아가기</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="내 기록 보관하기" />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8 })}>내가 남긴 이야기</Text>
        <Text style={text('regular', 14, 23, colors.gray, { paddingTop: 13 })}>{'내가 쓴 글과 올린 사진을\n파일로 받아둘 수 있어요.'}</Text>
        <View style={styles.summary}>
          <Text style={text('medium', 13, 19)}>내가 남긴 기록</Text>
          <Text style={text('regular', 11, 16, colors.gray)}>{amount}</Text>
        </View>
        <View accessibilityRole="radiogroup" style={{ gap: 12, paddingTop: 28 }}>
          {FORMATS.map((f) => {
            const selected = f.key === format;
            return (
              <Pressable key={f.key} accessibilityRole="radio" accessibilityState={{ selected }} disabled={progress !== undefined} onPress={() => setFormat(f.key)} style={[styles.option, selected && { borderColor: colors.ink }]}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={text('medium', 14, 20)}>{f.label}</Text>
                  <Text style={text('regular', 11, 16, colors.gray)}>{f.note}</Text>
                </View>
                <View style={[styles.radio, selected && { borderWidth: 5, borderColor: colors.ink }]} />
              </Pressable>
            );
          })}
        </View>
        {partner ? <Text style={text('regular', 11, 23, colors.gray, { paddingTop: 14 })}>{withParticle(partner.name, '가')} 남긴 글과 사진은 포함되지 않아요.</Text> : null}
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={progress === undefined ? '파일로 준비하기' : `준비하고 있어요 ${Math.round(progress * 100)}%`} disabled={progress !== undefined || empty} onPress={prepare} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 },
  summary: { marginTop: 26, height: 79, borderRadius: 14, backgroundColor: colors.surface, paddingHorizontal: 18, justifyContent: 'center', gap: 4 },
  option: { minHeight: 84, flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 14, borderWidth: 1.2, borderColor: colors.border },
  radio: { width: 17, height: 17, borderRadius: 9, borderWidth: 1.2, borderColor: colors.checkbox },
  done: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 44, paddingBottom: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20 },
  textButton: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
