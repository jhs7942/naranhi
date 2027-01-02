import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { Image as CachedImage } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Print from 'expo-print';
import { Zip, ZipPassThrough } from 'fflate';
import { Image } from 'react-native';

import type { DateKey, DiaryEntry, Photo } from '@/data/types';
import { fmt, weekday } from './date';

export interface ExportedFile {
  uri: string;
  name: string;
  mimeType: string;
  /** 아이폰이 파일 종류를 알아보는 이름 */
  uti: string;
}

type Progress = (ratio: number) => void;

/** PDF에 넣는 사진의 가로 픽셀. 사진이 많아도 파일을 만들 수 있게 줄인다 */
const PDF_PHOTO_WIDTH = 900;

const exportDir = () => new Directory(Paths.cache, 'export');

/** 전에 만든 파일을 지우고 빈 폴더를 준비한다 */
function freshDir(): Directory {
  const dir = exportDir();
  if (dir.exists) dir.delete();
  dir.create({ intermediates: true });
  return dir;
}

/** 파일 이름에 쓸 수 없는 글자를 뺀다 */
const fileName = (name: string, extension: string) => `나란히_${name.replace(/[\\/:*?"<>|\s]/g, '')}의_기록.${extension}`;

/** 사진을 기기 파일로 준비한다. 서버 사진은 내려받고, 아직 올리지 않은 사진은 그대로 쓴다 */
async function localPhoto(photo: Photo, dir: Directory): Promise<{ file: File; temporary: boolean }> {
  const uri = typeof photo.source === 'number' ? Image.resolveAssetSource(photo.source)?.uri : photo.source.uri;
  if (!uri) throw new Error('사진 주소가 없어요');
  if (uri.startsWith('file:')) return { file: new File(uri), temporary: false };
  const target = new File(dir, `${photo.id}.tmp.jpg`);
  // 한 번 본 사진은 기기에 남아 있다. 인터넷이 없거나 주소가 만료돼도 쓸 수 있다
  const key = typeof photo.source === 'number' ? undefined : photo.source.cacheKey;
  const cached = key ? await CachedImage.getCachePathAsync(key).catch(() => null) : null;
  if (cached) {
    await new File(cached.startsWith('file:') ? cached : `file://${cached}`).copy(target);
    return { file: target, temporary: true };
  }
  return { file: await File.downloadFileAsync(uri, target, { idempotent: true }), temporary: true };
}

/** 사진만 모은 ZIP. 한 장씩 파일에 이어 써서 사진이 많아도 메모리를 적게 쓴다 */
export async function exportZip(name: string, photos: Photo[], onProgress: Progress): Promise<ExportedFile> {
  const dir = freshDir();
  const target = new File(dir, fileName(name, 'zip'));
  target.create();
  const handle = target.open(FileMode.ReadWrite);
  try {
    const zip = new Zip((error, chunk) => {
      if (error) throw error;
      handle.writeBytesSync(chunk);
    });
    const sorted = [...photos].sort((a, b) => a.takenOn.localeCompare(b.takenOn));
    for (const [i, photo] of sorted.entries()) {
      const { file, temporary } = await localPhoto(photo, dir);
      // JPEG는 이미 압축돼 있어 다시 압축하지 않고 담기만 한다
      const item = new ZipPassThrough(`${photo.takenOn}_${String(i + 1).padStart(3, '0')}.jpg`);
      zip.add(item);
      item.push(new Uint8Array(await file.arrayBuffer()), true);
      if (temporary) file.delete();
      onProgress((i + 1) / sorted.length);
    }
    zip.end();
  } finally {
    handle.close();
  }
  return { uri: target.uri, name: target.name, mimeType: 'application/zip', uti: 'public.zip-archive' };
}

/** 날짜별로 글과 사진을 담은 PDF */
export async function exportPdf(name: string, entries: DiaryEntry[], photos: Photo[], onProgress: Progress): Promise<ExportedFile> {
  const dir = freshDir();
  // 글에 붙인 사진은 글의 날짜에, 나머지는 찍은 날짜에 담는다
  const entryDate = new Map(entries.flatMap((e) => e.photoIds.map((id) => [id, e.date] as const)));
  const days = new Map<DateKey, { texts: string[]; images: string[] }>();
  const dayOf = (date: DateKey) => {
    const day = days.get(date) ?? { texts: [], images: [] };
    days.set(date, day);
    return day;
  };
  for (const entry of entries) if (entry.body) dayOf(entry.date).texts.push(`<p>${escapeHtml(entry.body)}</p>`);
  for (const [i, photo] of photos.entries()) {
    const { file, temporary } = await localPhoto(photo, dir);
    // 아이폰은 PDF를 만들 때 기기 파일을 읽지 못해 사진을 글자(base64)로 넣는다
    const image = await ImageManipulator.manipulate(file.uri).resize({ width: Math.min(PDF_PHOTO_WIDTH, photo.width) }).renderAsync();
    const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
    if (temporary) file.delete();
    dayOf(entryDate.get(photo.id) ?? photo.takenOn).images.push(`<img src="data:image/jpeg;base64,${base64}">`);
    // 마지막 5%는 PDF로 바꾸는 시간
    onProgress(((i + 1) / photos.length) * 0.95);
  }
  const body = [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, day]) => `<section><h2>${fmt.fullDay(date)} ${weekday(date)}요일</h2>${day.texts.join('')}${day.images.join('')}</section>`)
    .join('');
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
@page { margin: 48px; }
body { font-family: sans-serif; color: #191a18; }
h1 { font-size: 24px; }
h2 { font-size: 15px; margin: 32px 0 10px; break-after: avoid; }
p { font-size: 13px; line-height: 1.7; white-space: pre-wrap; margin: 0 0 12px; }
img { display: block; max-width: 100%; max-height: 520px; margin: 0 0 12px; break-inside: avoid; }
</style></head><body><h1>${escapeHtml(name)}의 기록</h1>${body}</body></html>`;
  const printed = await Print.printToFileAsync({ html });
  const target = new File(dir, fileName(name, 'pdf'));
  await new File(printed.uri).move(target);
  return { uri: new File(dir, fileName(name, 'pdf')).uri, name: fileName(name, 'pdf'), mimeType: 'application/pdf', uti: 'com.adobe.pdf' };
}

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 사진 한 장을 기기 파일로 준비해 그 주소를 돌려준다 (사진 상세의 '저장') */
export async function photoFileToShare(photo: Photo): Promise<string> {
  const { file } = await localPhoto(photo, freshDir());
  return file.uri;
}
