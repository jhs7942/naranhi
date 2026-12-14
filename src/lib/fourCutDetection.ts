import type { RawImageData } from 'jpeg-js';

type Preview = RawImageData<Uint8Array>;

/** 긴 띠는 방향과 무관하게 인식한다. 일반 인화지나 휴대폰 화면과 겹치는 비율은 분할선을 확인한다. */
export function isFourCutStrip(width: number, height: number) {
  const ratio = Math.max(width, height) / Math.min(width, height);
  return ratio >= 2.35 && ratio <= 4.25;
}

/** 사진의 대부분을 가로지르면서 주변보다 뚜렷한 경계만 남긴다. 위치는 전체 길이에 대한 비율이다. */
function dividers({ data, width, height }: Preview, vertical: boolean) {
  const length = vertical ? width : height;
  const span = vertical ? height : width;
  const step = vertical ? 4 : width * 4;
  const along = vertical ? width * 4 : 4;
  const margin = Math.floor(span * 0.08);
  const contrast = new Float32Array(length);
  for (let i = 1; i < length; i++) {
    let sum = 0;
    for (let j = margin; j < span - margin; j++) {
      const a = i * step + j * along;
      const b = a - step;
      const delta = Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2]);
      // 한두 군데 강한 빛이나 글자가 있어도 선 전체의 점수를 올리지 않도록 제한한다.
      sum += Math.min(1, delta / 120);
    }
    contrast[i] = sum / (span - 2 * margin);
  }

  const lines: number[] = [];
  const radius = Math.max(3, Math.round(length * 0.04));
  for (let i = radius; i < length - radius; i++) {
    const score = contrast[i];
    if (score < 0.5 || score < contrast[i - 1] || score < contrast[i + 1]) continue;
    let nearby = 0;
    for (let d = 2; d <= radius; d++) nearby += contrast[i - d] + contrast[i + d];
    if (score > nearby / (2 * (radius - 1)) + 0.28) lines.push(i / length);
  }
  return lines;
}

/** 위아래 로고·테두리 여백을 허용하되, 각 칸의 간격이 일정해야 한다. */
function hasPanels(lines: number[], count: number) {
  if (count === 2) return lines.some((line) => Math.abs(line - 0.5) <= 0.1);
  if (lines.length < count - 1) return false;
  for (const first of lines) {
    for (const last of lines) {
      const gap = (last - first) / (count - 2);
      if (gap < 0.74 / count || gap > 1.07 / count) continue;
      if (first < gap * 0.8 || 1 - last < gap * 0.8) continue;
      if (first - gap > 0.2 || 1 - last - gap > 0.2) continue;
      const expected = Array.from({ length: count - 3 }, (_, i) => first + (i + 1) * gap);
      if (expected.every((position) => lines.some((line) => Math.abs(line - position) < gap * 0.15))) return true;
    }
  }
  return false;
}

export function hasPhotoPanels(preview: Preview) {
  const columns = dividers(preview, true);
  const rows = dividers(preview, false);
  const strip = (lines: number[]) => [4, 5, 6, 7, 8].some((n) => hasPanels(lines, n));
  const grid = (lines: number[]) => hasPanels(lines, 2) || hasPanels(lines, 3);
  return strip(columns) || strip(rows) || (grid(columns) && grid(rows));
}
