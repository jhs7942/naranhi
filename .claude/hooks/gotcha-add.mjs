// gotcha 기록 도구: docs/gotchas.md 에 항목을 추가하고 대기 플래그를 해제한다.
//   node .claude/hooks/gotcha-add.mjs --title "..." --situation "..." --cause "..." --fix "..."
//   node .claude/hooks/gotcha-add.mjs --skip "실수가 아님: 사유"
import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'

const ROOT = join(import.meta.dirname, '..', '..')
const PENDING = join(import.meta.dirname, '..', '.gotcha-pending.json')
const LOG = join(ROOT, 'docs', 'gotchas.md')

const { values } = parseArgs({
  options: {
    title: { type: 'string' },
    situation: { type: 'string' },
    cause: { type: 'string' },
    fix: { type: 'string' },
    skip: { type: 'string' },
  },
})

if (values.skip !== undefined) {
  rmSync(PENDING, { force: true })
  console.log(`gotcha 기록 건너뜀: ${values.skip}`)
  process.exit(0)
}

const missing = ['title', 'situation', 'cause', 'fix'].filter((k) => !values[k]?.trim())
if (missing.length > 0) {
  console.error(`누락된 인자: ${missing.map((k) => `--${k}`).join(', ')}`)
  process.exit(1)
}

if (!existsSync(LOG)) {
  mkdirSync(dirname(LOG), { recursive: true })
  writeFileSync(
    LOG,
    '# Gotcha 로그\n\nClaude가 실수하고 바로잡은 사례 기록. CLAUDE.md·스킬에 반영할 후보다. 항목은 최신순이 아니라 추가순이다.\n',
  )
}

const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16)
appendFileSync(
  LOG,
  [
    '',
    `## ${stamp} · ${values.title.trim()}`,
    '',
    `- **실패 상황:** ${values.situation.trim()}`,
    `- **원인:** ${values.cause.trim()}`,
    `- **해결책:** ${values.fix.trim()}`,
    '',
  ].join('\n'),
)

rmSync(PENDING, { force: true })
console.log(`gotcha 기록 완료: docs/gotchas.md (${values.title.trim()})`)
