#!/usr/bin/env node
// OTA 안전 검사: 네이티브 fingerprint가 바뀌었는데 app.json의 expo.version이 그대로면
// 같은 runtimeVersion(appVersion 정책)으로 OTA가 나가서, 네이티브가 다른 APK에서 앱이 죽을 수 있다.
// 이 스크립트는 그런 상황을 PR 단계(ota-safety.yml)와 발행 직전(eas-update.yml)에서 막는다.
//
// 사용법 (저장소 루트에서, npm ci 이후):
//   node .github/scripts/ota-safety.mjs pr [--base-dir <머지 베이스 체크아웃 경로>]
//   node .github/scripts/ota-safety.mjs publish
//   node .github/scripts/ota-safety.mjs update-baseline
//
// 기준선(.github/ota-baseline.json)은 "현재 설치된 APK가 빌드된 커밋"의 Android fingerprint다.
// 새 APK를 `eas build --profile preview`로 빌드했다면, 그 빌드 커밋에서 아래 한 줄로 갱신해 커밋한다:
//   node .github/scripts/ota-safety.mjs update-baseline
//
// fingerprint는 expo-updates가 runtimeVersion `fingerprint` 정책에서 쓰는 것과 같은 명령으로 계산한다:
//   npx expo-updates fingerprint:generate --platform android
// (기본 balanced 프리셋은 expo.version 등 버전 필드를 해시에서 빼므로, 버전만 올리면 해시는 그대로다.)

import { execSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PLATFORM = 'android';
const BASELINE_PATH = '.github/ota-baseline.json';
const UPDATE_CMD = 'node .github/scripts/ota-safety.mjs update-baseline';

const [mode, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i += 2) args[rest[i].replace(/^--/, '')] = rest[i + 1];

function generateFingerprint(cwd) {
  const out = execSync(`npx expo-updates fingerprint:generate --platform ${PLATFORM}`, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return JSON.parse(out);
}

function readVersion(dir) {
  return JSON.parse(readFileSync(path.join(dir, 'app.json'), 'utf8')).expo.version;
}

function readBaseline() {
  if (!existsSync(BASELINE_PATH)) return null;
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
}

// 두 fingerprint의 소스 차이를 사람이 읽을 수 있는 줄 목록으로 만든다.
function diffSources(base, head) {
  const dir = mkdtempSync(path.join(tmpdir(), 'ota-fp-'));
  const a = path.join(dir, 'base.json');
  const b = path.join(dir, 'head.json');
  writeFileSync(a, JSON.stringify(base));
  writeFileSync(b, JSON.stringify(head));
  try {
    const out = execSync(`npx @expo/fingerprint fingerprint:diff "${a}" "${b}"`, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    // 자세한 내용(바뀌기 전후 contents 등)은 작업 로그에 남긴다.
    console.log('fingerprint diff (머지 베이스 → PR):');
    console.log(out);
    const items = JSON.parse(out);
    return items.map((item) => {
      const src = item.afterSource ?? item.addedSource ?? item.removedSource;
      const name = src.filePath ?? src.id;
      return `- \`${item.op}\` ${src.type} \`${name}\` (${(src.reasons ?? []).join(', ')})`;
    });
  } catch (e) {
    return [`- (diff 계산 실패: ${e.message.split('\n')[0]})`];
  }
}

const summaryLines = [];
function summary(line = '') {
  summaryLines.push(line);
}
function flushSummary() {
  const text = summaryLines.join('\n') + '\n';
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  else process.stdout.write(text);
}
function setOutput(key, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
}
function annotate(level, msg) {
  // GitHub 주석은 한 줄이어야 하므로 줄바꿈을 %0A로 인코딩한다.
  console.log(`::${level}::${msg.replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}`);
}

function updateBaseline() {
  const fp = generateFingerprint(process.cwd());
  const baseline = { version: readVersion('.'), androidFingerprint: fp.hash };
  writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, 2) + '\n');
  console.log(`${BASELINE_PATH} 갱신: ${JSON.stringify(baseline)}`);
}

function runPr() {
  const head = generateFingerprint(process.cwd());
  const headVersion = readVersion('.');
  const baseline = readBaseline();
  const baseDir = args['base-dir'];
  let base = null;
  let baseVersion = null;
  if (baseDir && existsSync(path.join(baseDir, 'app.json'))) {
    baseVersion = readVersion(baseDir);
    try {
      base = generateFingerprint(baseDir);
    } catch (e) {
      console.log(`머지 베이스 fingerprint 계산 실패: ${e.message.split('\n')[0]}`);
    }
  }
  const prChangedNative = base ? base.hash !== head.hash : null;
  const diffLines = base && prChangedNative ? diffSources(base, head) : [];

  summary('## OTA 안전 검사 (Android fingerprint)');
  summary();
  summary('| | version | fingerprint |');
  summary('|---|---|---|');
  summary(`| PR head | \`${headVersion}\` | \`${head.hash}\` |`);
  if (base) summary(`| 머지 베이스 (main) | \`${baseVersion}\` | \`${base.hash}\` |`);
  if (baseline) summary(`| 기준선 (\`${BASELINE_PATH}\`, 설치된 APK) | \`${baseline.version}\` | \`${baseline.androidFingerprint}\` |`);
  summary();
  if (diffLines.length) {
    summary('### 이 PR이 바꾼 네이티브 fingerprint 소스');
    summary();
    diffLines.forEach((l) => summary(l));
    summary();
  }

  let failed = false;
  let message;
  if (baseline) {
    if (headVersion !== baseline.version) {
      message =
        `version이 기준선(${baseline.version})과 다른 ${headVersion}입니다. 새 runtimeVersion이므로 ` +
        `머지 후 \`eas build --profile preview\`로 새 APK를 빌드해야 하고, 이 버전의 OTA는 새 APK에만 전달됩니다. ` +
        `새 APK 빌드 후 \`${UPDATE_CMD}\`로 기준선을 갱신해야 eas-update 워크플로가 OTA를 발행합니다.`;
      summary(`**통과 (새 빌드 필요)** — ${message}`);
      annotate('notice', message);
    } else if (head.hash === baseline.androidFingerprint) {
      message = `네이티브 fingerprint가 설치된 APK(기준선, version ${baseline.version})와 같습니다. OTA로 안전하게 배포할 수 있습니다.`;
      summary(`**통과** — ${message}`);
    } else {
      failed = true;
      const cause =
        prChangedNative === false
          ? `이 PR은 main 대비 네이티브를 바꾸지 않았지만, main 자체가 이미 기준선과 다릅니다(기준선이 오래됐거나 main에 네이티브 변경이 들어간 상태). 기준선과 main을 먼저 확인하세요.`
          : `이 PR이 네이티브 레이어(네이티브 모듈 추가/버전 변경, app.json 플러그인·권한·android 설정 등)를 바꿨습니다.`;
      message =
        `네이티브 fingerprint가 바뀌었는데 app.json의 expo.version이 기준선과 같은 ${headVersion}입니다. ` +
        `이대로 머지하면 같은 runtimeVersion으로 OTA가 나가 기존 APK에서 앱이 실행 중 크래시할 수 있습니다.\n` +
        `${cause}\n` +
        `해결: app.json의 expo.version을 올리세요(예: ${headVersion} → 다음 버전). 머지 후 \`eas build --profile preview\`로 새 APK를 빌드하고, ` +
        `그 커밋에서 \`${UPDATE_CMD}\`로 기준선을 갱신해야 합니다.`;
      summary(`**실패** — ${message.replace(/\n/g, '\n\n')}`);
      annotate('error', message + (diffLines.length ? `\n바뀐 소스:\n${diffLines.join('\n')}` : ''));
    }
    const baseBaselinePath = baseDir && path.join(baseDir, BASELINE_PATH);
    if (baseBaselinePath && existsSync(baseBaselinePath)) {
      const baseBaseline = readFileSync(baseBaselinePath, 'utf8');
      if (baseBaseline.trim() !== readFileSync(BASELINE_PATH, 'utf8').trim()) {
        const warn = `이 PR이 ${BASELINE_PATH}를 바꿨습니다. 기준선은 새 APK를 빌드한 직후에만, 그 빌드 커밋의 fingerprint로 갱신해야 합니다.`;
        summary();
        summary(`> 주의: ${warn}`);
        annotate('warning', warn);
      }
    }
  } else {
    // 기준선 파일이 없으면 머지 베이스와만 비교한다.
    summary(`> 기준선 파일(\`${BASELINE_PATH}\`)이 없어 머지 베이스(main)와만 비교합니다.`);
    summary();
    if (!base) {
      failed = true;
      message = '기준선 파일도 없고 머지 베이스 fingerprint도 계산하지 못해 검사할 수 없습니다.';
      summary(`**실패** — ${message}`);
      annotate('error', message);
    } else if (!prChangedNative) {
      summary('**통과** — 네이티브 fingerprint가 main과 같습니다.');
    } else if (headVersion === baseVersion) {
      failed = true;
      message =
        `이 PR이 네이티브 fingerprint를 바꿨는데 app.json의 expo.version이 main과 같은 ${headVersion}입니다. ` +
        `expo.version을 올리고, 머지 후 \`eas build --profile preview\`로 새 APK를 빌드하세요.`;
      summary(`**실패** — ${message}`);
      annotate('error', message + `\n바뀐 소스:\n${diffLines.join('\n')}`);
    } else {
      message = `네이티브가 바뀌었고 version도 ${baseVersion} → ${headVersion}로 올렸습니다. 머지 후 새 APK 빌드가 필요합니다.`;
      summary(`**통과 (새 빌드 필요)** — ${message}`);
      annotate('notice', message);
    }
  }
  flushSummary();
  process.exit(failed ? 1 : 0);
}

function runPublish() {
  const head = generateFingerprint(process.cwd());
  const headVersion = readVersion('.');
  const baseline = readBaseline();

  summary('## OTA 발행 전 안전 검사 (Android fingerprint)');
  summary();
  summary(`- 이 커밋: version \`${headVersion}\`, fingerprint \`${head.hash}\``);
  if (baseline) summary(`- 기준선 (설치된 APK): version \`${baseline.version}\`, fingerprint \`${baseline.androidFingerprint}\``);
  summary();

  if (!baseline) {
    const msg = `${BASELINE_PATH}가 없어 설치된 APK와의 네이티브 호환성을 확인할 수 없으므로 발행하지 않습니다. 설치된 APK의 빌드 커밋에서 \`${UPDATE_CMD}\`로 만들어 커밋하세요.`;
    summary(`**실패** — ${msg}`);
    annotate('error', msg);
    setOutput('publish', 'false');
    flushSummary();
    process.exit(1);
  }
  if (headVersion !== baseline.version) {
    const msg =
      `app.json version(${headVersion})이 기준선(${baseline.version})과 다릅니다. 새 버전은 새 APK 빌드 후 baseline을 갱신해야 OTA를 보낸다. ` +
      `\`eas build --profile preview\`로 새 APK를 빌드한 뒤 그 커밋에서 \`${UPDATE_CMD}\`를 실행해 커밋하세요. 이번에는 발행을 건너뜁니다.`;
    summary(`**건너뜀** — ${msg}`);
    annotate('notice', msg);
    setOutput('publish', 'false');
    flushSummary();
    return;
  }
  if (head.hash !== baseline.androidFingerprint) {
    const msg =
      `네이티브 fingerprint가 설치된 APK(기준선)와 다른데 version은 같은 ${headVersion}입니다. ` +
      `이 업데이트를 발행하면 기존 APK에서 크래시할 수 있어 발행을 중단합니다. ` +
      `expo.version을 올리고 새 APK를 빌드하거나, 네이티브 변경을 되돌리세요. ` +
      `(기준선이 실제 APK와 다르게 잘못 기록됐다면 APK 빌드 커밋에서 \`${UPDATE_CMD}\`로 고치세요.)`;
    summary(`**실패** — ${msg}`);
    annotate('error', msg);
    setOutput('publish', 'false');
    flushSummary();
    process.exit(1);
  }
  summary('**통과** — 설치된 APK와 네이티브 fingerprint가 같아 OTA를 발행합니다.');
  setOutput('publish', 'true');
  flushSummary();
}

if (mode === 'pr') runPr();
else if (mode === 'publish') runPublish();
else if (mode === 'update-baseline') updateBaseline();
else {
  console.error('사용법: node .github/scripts/ota-safety.mjs <pr|publish|update-baseline> [--base-dir <dir>]');
  process.exit(2);
}
