import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui';
import { backOr } from '@/lib/connectFlow';
import { colors, text } from '@/theme/tokens';

/** 약관·방침의 한 조항. title이 비면 바로 위 조항에 이어지는 문단이다. lines는 문단, items는 글머리표 목록 */
export interface PolicySection {
  title: string;
  lines?: string[];
  items?: string[];
}

/**
 * 이용약관·개인정보 처리방침처럼 글로만 된 안내 화면.
 * 주소로 바로 열 수도 있어서(웹), 돌아갈 화면이 없으면 뒤로 가기는 첫 화면으로 간다.
 */
export function PolicyPage({ title, intro, sections, effectiveDate }: { title: string; intro: string; sections: PolicySection[]; effectiveDate: string }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        {/* 로그인 전이면 첫 화면 대신 로그인 화면이 나온다 */}
        <IconButton icon="chevronLeft" label="뒤로" onPress={() => backOr('/')} />
        <Text style={text('bold', 16, 20)}>{title}</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.page}>
          <Text style={text('regular', 14, 22, colors.text2)}>{intro}</Text>
          {sections.map((section, i) => (
            <View key={section.title || `more-${i}`} style={section.title ? styles.section : styles.subSection}>
              {section.title ? <Text style={text('bold', 16, 23)}>{section.title}</Text> : null}
              {section.lines?.map((line) => (
                <Text key={line} style={text('regular', 14, 22, colors.text2, { paddingTop: 6 })}>
                  {line}
                </Text>
              ))}
              {section.items?.map((item) => (
                <View key={item} style={styles.item}>
                  <Text style={text('regular', 14, 22, colors.text2)}>•</Text>
                  <Text style={text('regular', 14, 22, colors.text2, { flex: 1 })}>{item}</Text>
                </View>
              ))}
            </View>
          ))}
          <Text style={text('regular', 12.5, 19, colors.gray, { paddingTop: 28 })}>시행일: {effectiveDate}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  body: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 40 },
  // 웹처럼 넓은 화면에서도 글줄이 너무 길어지지 않게 한다
  page: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  section: { paddingTop: 26 },
  subSection: { paddingTop: 12 },
  item: { flexDirection: 'row', gap: 8, paddingTop: 6, paddingLeft: 2 },
});
