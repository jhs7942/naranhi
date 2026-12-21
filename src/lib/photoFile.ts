import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat, type ImageManipulatorContext } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'jpeg-js';
import { Platform } from 'react-native';

import type { DateKey, FourCutLayout } from '@/data/types';
import { takenDateOf } from '@/lib/exifDate';
import { hasPhotoPanels, isFourCutStrip } from '@/lib/fourCutDetection';

/** 올릴 사진의 긴 변 최대 픽셀. 휴대폰 화면에서 크게 봐도 충분하고 올리는 시간은 짧다 */
const MAX_SIDE = 2048;

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
  /** 사진에 적힌 찍은 날. 없을 수 있다 */
  takenOn?: DateKey;
  fourCutLayout?: FourCutLayout;
}

/** 아직 서버에 올리지 않은 사진을 두는 앱 폴더 */
const pendingDir = () => new Directory(Paths.document, 'pending-photos');

/** 저장해 둔 파일 이름 → 지금 주소. 아이폰은 앱을 업데이트하면 앱 폴더 위치가 바뀌어 이름만 기억한다 */
export function pendingPhotoUri(file: string): string {
  return Platform.OS === 'web' ? file : new File(pendingDir(), file).uri;
}

/** 주소 → 기억할 파일 이름 (웹은 주소 그대로) */
export function pendingPhotoFile(uri: string): string {
  return Platform.OS === 'web' ? uri : uri.slice(uri.lastIndexOf('/') + 1);
}

/** 올릴 파일 내용. 파일이 사라졌으면 undefined */
export async function readPendingPhoto(file: string): Promise<ArrayBuffer | undefined> {
  if (Platform.OS === 'web') return fetch(file).then((r) => r.arrayBuffer(), () => undefined);
  const target = new File(pendingDir(), file);
  return target.exists ? target.arrayBuffer() : undefined;
}

export function removePendingPhoto(file: string) {
  if (Platform.OS === 'web') return;
  const target = new File(pendingDir(), file);
  if (target.exists) target.delete();
}

async function chooseAssets(limit: number, exif: boolean) {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
    exif,
    quality: 1,
  });
  return result.canceled ? [] : result.assets.slice(0, limit);
}

// 여러 번 추가해도 디코딩 중인 사진은 최대 세 장. 한 장이 끝나면 바로 다음 장을 처리한다.
let active = 0;
const waiting: (() => void)[] = [];
async function prepare(asset: ImagePicker.ImagePickerAsset, diary: boolean): Promise<PickedPhoto> {
  if (active < 3) active++;
  else await new Promise<void>((resolve) => waiting.push(resolve));
  try {
    const [photo, takenOn] = await Promise.all([shrink(asset, diary), diary ? undefined : takenDateOf(asset)]);
    return { ...photo, takenOn };
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

/** 사진첩에는 촬영일을 사용한다. */
export async function pickPhotos(limit: number): Promise<PickedPhoto[]> {
  return Promise.all((await chooseAssets(limit, true)).map((asset) => prepare(asset, false)));
}

/** 일기는 원본으로 즉시 미리 보고, 글을 쓰는 동안 업로드용 파일을 준비한다. */
export interface DiaryPhoto {
  preview: string;
  ready: Promise<PickedPhoto | undefined>;
}

export async function pickDiaryPhotos(limit: number): Promise<DiaryPhoto[]> {
  return (await chooseAssets(limit, false)).map((asset) => ({
    preview: asset.uri,
    ready: prepare(asset, true).catch(() => undefined),
  }));
}

async function shrink({ uri }: ImagePicker.ImagePickerAsset, detectFourCut: boolean): Promise<PickedPhoto> {
  if (Platform.OS === 'web') return shrinkWeb(uri, detectFourCut);
  // 원본 전체를 메모리에 펼치기 전에 해상도를 제한한다.
  const context = ImageManipulator.manipulate(uri, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE });
  try {
    const image = await context.renderAsync();
    const [saved, fourCut] = await Promise.all([
      image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 }).finally(() => image.release()),
      detectFourCut && (isFourCutStrip(image.width, image.height) || detectPanels(context)),
    ]);
    const photo = {
      width: saved.width, height: saved.height,
      fourCutLayout: fourCut ? fourCutLayoutOf(saved.width, saved.height) : undefined,
    };
    // 임시 폴더의 파일은 언제든 지워질 수 있다. 인터넷이 없어도 나중에 올릴 수 있게 앱 폴더로 옮긴다
    const dir = pendingDir();
    if (!dir.exists) dir.create({ intermediates: true });
    const target = new File(dir, `${Crypto.randomUUID()}.jpg`);
    await new File(saved.uri).move(target);
    return { ...photo, uri: target.uri };
  } finally {
    context.release();
  }
}

/** 저장용 사진을 만든 뒤 같은 컨텍스트에서 검사 전용 축소본만 뽑는다. */
async function detectPanels(context: ImageManipulatorContext): Promise<boolean> {
  try {
    const preview = await context.resize({ width: 160, height: 160 }).renderAsync();
    const { uri } = await preview.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 }).finally(() => preview.release());
    try {
      const bytes = await new File(uri).bytes();
      return hasPhotoPanels(decode(bytes, { useTArray: true, maxResolutionInMP: 1 }));
    } finally {
      new File(uri).delete();
    }
  } catch {
    // 분할선을 읽지 못해도 원래 사진은 일기에 붙일 수 있어야 한다.
    return false;
  }
}

/** 웹에서는 캔버스에서 바로 분할선을 읽어 중간 파일과 추가 인코딩을 피한다. */
async function shrinkWeb(uri: string, detectFourCut: boolean): Promise<PickedPhoto> {
  const image = new Image();
  image.src = uri;
  await image.decode();
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('JPEG encoding failed');
  let fourCut = detectFourCut && isFourCutStrip(width, height);
  if (detectFourCut && !fourCut) {
    canvas.width = canvas.height = 160;
    ctx.drawImage(image, 0, 0, 160, 160);
    const { data } = ctx.getImageData(0, 0, 160, 160);
    fourCut = hasPhotoPanels({ width: 160, height: 160, data: new Uint8Array(data.buffer) });
  }
  canvas.width = canvas.height = 0;
  return { uri: URL.createObjectURL(blob), width, height, fourCutLayout: fourCut ? fourCutLayoutOf(width, height) : undefined };
}

/** 네컷 사진의 모양을 가로세로 비율로 정한다 */
export function fourCutLayoutOf(width: number, height: number): FourCutLayout {
  const ratio = height / width;
  if (ratio < 1) return 'wide';
  if (ratio < 1.9) return 'grid';
  return ratio < 2.7 ? 'tall' : 'strip';
}
