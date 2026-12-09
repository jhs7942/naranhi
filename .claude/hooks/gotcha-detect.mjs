// UserPromptSubmit 훅: 사용자의 교정 표현을 감지해 gotcha 기록 대기 플래그를 세운다.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PENDING = join(import.meta.dirname, '..', '.gotcha-pending.json')

// 교정 신호 패턴 (오탐은 Stop 훅에서 --skip 으로 넘길 수 있다)
const CORRECTION =
  /(아니[,.\s]|아니야|아닌데|그게 아니|틀렸|잘못|다시 (해|하|만들|써|짜)|왜 (이렇게|안|못)|안 ?(돼|되|됨)|되돌려|원래대로|내가 (말|요청|시킨)|하지 ?마|그렇게 말고|\bwrong\b|\bundo\b|\brevert\b)/i

let input = {}
try {
  input = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

const prompt = String(input.prompt ?? '')
if (!CORRECTION.test(prompt)) process.exit(0)

writeFileSync(
  PENDING,
  JSON.stringify({
    at: new Date().toISOString(),
    session: input.session_id ?? null,
    prompt: prompt.slice(0, 200),
    blocked: false,
  }),
)

const context = [
  '[gotcha 훅] 사용자 메시지가 이전 결과에 대한 교정으로 보입니다.',
  '요청을 바로잡은 뒤, 실제로 내가 실수한 것이었다면 아래 명령으로 gotcha를 기록하세요(한국어, 재현 가능하게 구체적으로).',
  '  node .claude/hooks/gotcha-add.mjs --title "한 줄 제목" --situation "무엇을 했고 무엇이 틀렸나" --cause "왜 틀렸나" --fix "어떻게 해야 하나"',
  '실수가 아니라 단순 요구 변경·추가 질문이라면 다음으로 넘기세요.',
  '  node .claude/hooks/gotcha-add.mjs --skip "사유"',
].join('\n')

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext: context,
    },
  }),
)
