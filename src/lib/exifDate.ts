import { File, FileMode } from 'expo-file-system';
import type * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { DateKey } from '@/data/types';

/** 촬영 정보는 JPEG 파일 앞부분에 있다. 이만큼만 읽는다 */
const HEAD_BYTES = 128 * 1024;

/**
 * 고른 사진의 찍은 날. 모르면 undefined.
 * 1) 사진 선택기가 넘겨준 촬영 정보(exif)에서 찾고
 * 2) 없으면(웹, 일부 안드로이드 선택기) 원본 파일 앞부분을 직접 읽어 찾는다.
 * 크기를 줄이기 전에 불러야 한다. 줄여서 다시 저장하면 촬영 정보가 지워진다.
 */
export async function takenDateOf(asset: ImagePicker.ImagePickerAsset): Promise<DateKey | undefined> {
  const fromPicker = dateFromExifObject(asset.exif);
  if (fromPicker) return fromPicker;
  try {
    const head = await readHead(asset);
    return head ? dateFromJpeg(head) : undefined;
  } catch {
    // 파일을 읽지 못하면 찍은 날을 모르는 것으로 본다
    return undefined;
  }
}

/** 선택기가 준 exif 객체. 기기마다 키 위치가 달라 여러 곳을 본다 */
function dateFromExifObject(exif: Record<string, unknown> | null | undefined): DateKey | undefined {
  if (!exif) return undefined;
  const exifBlock = exif['{Exif}'] as Record<string, unknown> | undefined;
  const tiffBlock = exif['{TIFF}'] as Record<string, unknown> | undefined;
  const candidates = [
    exif.DateTimeOriginal,
    exifBlock?.DateTimeOriginal,
    exif.DateTimeDigitized,
    exifBlock?.DateTimeDigitized,
    exif.DateTime,
    tiffBlock?.DateTime,
  ];
  for (const raw of candidates) {
    const date = typeof raw === 'string' ? toDateKey(raw) : undefined;
    if (date) return date;
  }
  return undefined;
}

/** '2026:12:03 10:20:30' → '2026-12-03'. 빈 값('0000:00:00')이면 undefined */
function toDateKey(raw: string): DateKey | undefined {
  const match = /^(\d{4})[:-](\d{2})[:-](\d{2})/.exec(raw.trim());
  if (!match || match[1] === '0000' || match[2] === '00' || match[3] === '00') return undefined;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** 원본 파일 앞부분 */
async function readHead(asset: ImagePicker.ImagePickerAsset): Promise<Uint8Array | undefined> {
  if (Platform.OS === 'web') {
    // 웹은 선택기가 원본 File을 함께 준다
    const blob: Blob = asset.file ? asset.file : await fetch(asset.uri).then((r) => r.blob());
    return new Uint8Array(await blob.slice(0, HEAD_BYTES).arrayBuffer());
  }
  const handle = new File(asset.uri).open(FileMode.ReadOnly);
  try {
    return await handle.readBytes(HEAD_BYTES);
  } finally {
    handle.close();
  }
}

/**
 * JPEG 안의 EXIF에서 찍은 날을 찾는다.
 * 찍은 시각(DateTimeOriginal) → 디지털화 시각(DateTimeDigitized) → 파일 시각(DateTime) 순으로 본다.
 */
function dateFromJpeg(bytes: Uint8Array): DateKey | undefined {
  // JPEG는 FF D8로 시작하고, 이어지는 조각(segment) 중 APP1(FF E1)에 'Exif'가 있다
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 2;
  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) return undefined;
    const marker = bytes[pos + 1];
    const size = view.getUint16(pos + 2);
    // 'Exif\0\0' 다음이 TIFF 머리글
    if (marker === 0xe1 && ascii(bytes, pos + 4, 4) === 'Exif') return dateFromTiff(view, pos + 10);
    // 사진 데이터(SOS)부터는 촬영 정보가 없다
    if (marker === 0xda) return undefined;
    pos += 2 + size;
  }
  return undefined;
}

const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_TIME = 0x0132;
const TAG_ORIGINAL = 0x9003;
const TAG_DIGITIZED = 0x9004;

function dateFromTiff(view: DataView, tiff: number): DateKey | undefined {
  if (tiff + 8 > view.byteLength) return undefined;
  // II = 작은 쪽부터, MM = 큰 쪽부터 숫자를 적는다
  const little = view.getUint16(tiff) === 0x4949;
  const u16 = (at: number) => view.getUint16(at, little);
  const u32 = (at: number) => view.getUint32(at, little);

  /** IFD(태그 목록)에서 원하는 태그들의 값 위치를 모은다 */
  const readIfd = (offset: number) => {
    const found = new Map<number, { count: number; at: number }>();
    const start = tiff + offset;
    if (start + 2 > view.byteLength) return found;
    const entries = u16(start);
    for (let i = 0; i < entries; i++) {
      const entry = start + 2 + i * 12;
      if (entry + 12 > view.byteLength) break;
      const tag = u16(entry);
      const count = u32(entry + 4);
      // 4바이트를 넘는 값은 다른 곳에 있고, 여기에는 그 위치가 적혀 있다
      const at = count > 4 ? tiff + u32(entry + 8) : entry + 8;
      found.set(tag, { count, at });
    }
    return found;
  };
  const text = (field?: { count: number; at: number }) => {
    if (!field || field.at + field.count > view.byteLength) return undefined;
    return toDateKey(ascii(new Uint8Array(view.buffer, view.byteOffset, view.byteLength), field.at, Math.min(field.count, 19)));
  };

  const ifd0 = readIfd(u32(tiff + 4));
  const exifPointer = ifd0.get(TAG_EXIF_IFD);
  const exifIfd = exifPointer ? readIfd(u32(exifPointer.at)) : new Map<number, { count: number; at: number }>();
  return text(exifIfd.get(TAG_ORIGINAL)) ?? text(exifIfd.get(TAG_DIGITIZED)) ?? text(ifd0.get(TAG_DATE_TIME));
}

function ascii(bytes: Uint8Array, from: number, length: number): string {
  let out = '';
  for (let i = from; i < from + length && i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}
