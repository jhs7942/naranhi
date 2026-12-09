// Stop 훅: 교정이 감지됐는데 gotcha 기록(또는 skip)이 없으면 한 번만 종료를 막고 기록을 요구한다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PENDING = join(import.meta.dirname, '..', '.gotcha-pending.json')

let input = {}
try {
  input = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

if (!existsSync(PENDING)) process.exit(0)

let pending
try {
  pending = JSON.parse(readFileSync(PENDING, 'utf8'))
} catch {
  process.exit(0)
}

// 무한 루프 방지: 이미 한 번 막았거나 Stop 훅에 의한 재진입이면 통과
if (input.stop_hook_active || pending.blocked) process.exit(0)

writeFileSync(PENDING, JSON.stringify({ ...pending, blocked: true }))

process.stdout.write(
  JSON.stringify({
    decision: 'block',
    reason: [
      `사용자 교정이 감지됐지만(“${pending.prompt}”) gotcha 기록이 없습니다.`,
      '내 실수였다면 기록하세요:',
      '  node .claude/hooks/gotcha-add.mjs --title "..." --situation "..." --cause "..." --fix "..."',
      '실수가 아니었다면:',
      '  node .claude/hooks/gotcha-add.mjs --skip "사유"',
    ].join('\n'),
  }),
)
