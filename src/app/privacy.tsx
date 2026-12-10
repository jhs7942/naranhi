import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui';
import { backOr } from '@/lib/connectFlow';
import { colors, text } from '@/theme/tokens';

/*
 * 개인정보 처리방침.
 * 로그인 전에도 볼 수 있어야 해서(로그인 화면 아래 문구, 네이버·구글 검수용 주소) 로그인 여부와 상관없이 열린다.
 * 웹으로 배포하면 /privacy 주소가 그대로 공개 페이지가 된다.
 *
 * 내용은 지금 앱이 실제로 받는 정보와 보관 방식에 맞춰 썼다. 기능이 바뀌면 여기도 같이 고친다.
 * 법률 검토를 거친 문서가 아니므로, 출시 전에 한 번 검토받는 것이 좋다.
 */

// 운영자와 개인정보 문의처 (2026-12-11 은서님이 정함). 비우면 화면에 '[정해지면 적어요]'로 보인다
const OPERATOR = '문은서';
const CONTACT_EMAIL = 'rlashfod0202@gmail.com';
/** 이 방침을 적용하기 시작한 날. 내용을 바꾸면 날짜도 바꾸고, 바뀐 점을 앱에서 알린다 */
const EFFECTIVE_DATE = '2026년 12월 11일';

const blank = (value: string) => value || '[정해지면 적어요]';

/** 한 조항. lines는 문단, items는 글머리표 목록 */
interface Section {
  title: string;
  lines?: string[];
  items?: string[];
}

const SECTIONS: Section[] = [
  {
    title: '1. 개인정보를 쓰는 목적',
    lines: ['나란히는 두 사람이 일기, 사진, 일정을 함께 기록하는 앱이에요. 아래 목적에만 개인정보를 쓰고, 목적이 바뀌면 미리 알려 드려요.'],
    items: [
      '회원 식별과 로그인 유지',
      '커플 연결과, 연결된 두 사람 사이의 기록 공유',
      '일기·사진·일정·위시리스트 저장과 기기 간 동기화',
      '기념일 계산과 일정 미리 알림',
      '문의 응대와 서비스 안정성 확인',
    ],
  },
  {
    title: '2. 받는 개인정보',
    lines: ['간편 로그인으로 가입할 때 (고른 서비스에서만 받아요)'],
    items: [
      '카카오·네이버·구글 계정 식별 번호, 이름, 이메일 주소',
      '(선택) 별명, 프로필 사진: 네이버·구글에서 동의한 경우',
    ],
  },
  {
    title: '',
    lines: ['앱을 쓰면서 직접 남기는 정보'],
    items: [
      '닉네임, 생일, 처음 만난 날(연애 시작일)',
      '일기 글과 하트, 사진과 사진에 쓴 한 줄 글귀',
      '일정(제목, 날짜, 메모, 알림 시점)과 위시리스트',
      "'보고 싶어' 같은 상대에게 보내는 알림 기록",
    ],
  },
  {
    title: '',
    lines: ['자동으로 남는 정보'],
    items: [
      '서비스 이용 기록과 접속 기록(접속 시각, IP 주소 등). 서버가 오류 확인과 보안을 위해 남겨요',
      '사진의 찍은 날짜: 사진첩에 넣을 날짜를 정하려고 기기 안에서만 읽어요. 올리는 사진은 크기를 줄여 다시 저장하므로 위치 등 촬영 정보는 서버에 남지 않아요',
    ],
  },
  {
    title: '3. 보관 기간과 파기',
    items: [
      '회원 탈퇴(계정 삭제)를 요청하면 한 달 동안 보관한 뒤 지워요. 그 사이 다시 로그인하면 삭제를 취소할 수 있어요',
      '커플 연결을 해제하면 함께 쓰던 기록을 한 달 동안 보관해요. 그 안에 같은 상대와 다시 연결하면 그대로 돌아오고, 지나면 완전히 지워요',
      '법령에 따라 보관해야 하는 정보는 그 법령이 정한 기간 동안만 따로 보관해요',
      '지울 때는 서버의 기록과 사진 파일을 다시 살릴 수 없는 방법으로 지워요',
    ],
  },
  {
    title: '4. 다른 사람에게 주는 경우',
    lines: [
      '나란히는 개인정보를 다른 회사나 사람에게 팔거나 넘기지 않아요.',
      '다만 앱의 목적상, 커플로 연결된 상대는 내 닉네임과 생일, 내가 남긴 일기·사진·일정·위시리스트를 볼 수 있어요. 연결된 두 사람 외에는 누구도 기록을 볼 수 없어요.',
      '법령에 정해진 절차에 따라 수사기관 등이 요청하는 경우는 예외예요.',
    ],
  },
  {
    title: '5. 처리를 맡기는 곳과 해외 보관',
    lines: ['서비스를 운영하기 위해 아래 회사의 서버를 써요.'],
    items: [
      'Supabase Inc.: 회원 정보, 기록, 사진의 저장과 로그인 처리. 서버는 일본(도쿄)에 있어요',
      '전송: 앱을 쓸 때마다 암호화된 연결(HTTPS)로 저장돼요',
      '보관 기간: 3번에 적은 기간과 같아요',
      '해외 보관을 원하지 않으면 회원 탈퇴로 거부할 수 있어요. 다만 이 경우 서비스를 쓸 수 없어요',
    ],
  },
  {
    title: '6. 이용자의 권리',
    lines: ['언제든 내 개인정보를 보거나, 고치거나, 지우거나, 처리를 멈춰 달라고 요청할 수 있어요.'],
    items: [
      '고치기: 설정 → 내 프로필',
      '내 기록 받기: 설정 → 데이터 내보내기',
      '지우기: 설정 → 계정 삭제',
      '그 밖의 요청은 아래 문의처로 보내 주시면 바로 처리해 드려요',
    ],
  },
  {
    title: '7. 안전하게 지키는 방법',
    items: [
      '모든 통신은 암호화(HTTPS)해요',
      '서버의 기록마다 접근 규칙을 두어, 커플로 연결된 두 사람만 서로의 기록을 읽을 수 있어요',
      '운영자가 기록에 접근하는 일은 오류 확인 등 꼭 필요한 경우로만 줄여요',
    ],
  },
  {
    title: '8. 만 14세 미만',
    lines: ['나란히는 만 14세 미만 아동을 대상으로 하지 않으며, 만 14세 미만의 개인정보를 일부러 받지 않아요.'],
  },
  {
    title: '9. 개인정보 보호책임자와 문의처',
    items: [`운영자: ${blank(OPERATOR)}`, `이메일: ${blank(CONTACT_EMAIL)}`],
  },
  {
    title: '',
    lines: ['개인정보 침해에 대한 신고나 상담은 개인정보침해신고센터(국번 없이 118), 개인정보분쟁조정위원회(1833-6972)에도 할 수 있어요.'],
  },
  {
    title: '10. 방침이 바뀔 때',
    lines: [`이 방침은 ${EFFECTIVE_DATE}부터 적용돼요. 내용이 바뀌면 적용 7일 전에 앱에서 알려 드려요.`],
  },
];

/** 개인정보 처리방침 화면 (로그인 화면 아래 문구, 설정 맨 아래에서 연다) */
export default function PrivacyScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        {/* 주소로 바로 열었으면(웹) 돌아갈 화면이 없으니 첫 화면으로 간다. 로그인 전이면 로그인 화면이 나온다 */}
        <IconButton icon="chevronLeft" label="뒤로" onPress={() => backOr('/')} />
        <Text style={text('bold', 16, 20)}>개인정보 처리방침</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.page}>
          <Text style={text('regular', 14, 22, colors.text2)}>나란히(이하 &apos;앱&apos;)는 이용자의 개인정보를 소중히 다루며, 개인정보 보호법 등 관련 법령을 지켜요.</Text>
          {SECTIONS.map((section, i) => (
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
          <Text style={text('regular', 12.5, 19, colors.gray, { paddingTop: 28 })}>시행일: {EFFECTIVE_DATE}</Text>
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
