import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { DateKey, FourCutLayout } from '@/data/types';
import { takenDateOf } from '@/lib/exifDate';

/** 올릴 사진의 긴 변 최대 픽셀. 휴대폰 화면에서 크게 봐도 충분하고 올리는 시간은 짧다 */
const MAX_SIDE = 2048;

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
  /** 사진에 적힌 찍은 날. 없을 수 있다 */
  takenOn?: DateKey;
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

/**
 * 보관함에서 사진을 고른다. 취소하면 빈 목록.
 * 고른 사진은 크기를 줄여 JPEG로 다시 저장한다. 이때 위치 같은 촬영 정보(EXIF)가 지워진다.
 */
export async function pickPhotos(limit: number): Promise<PickedPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
    exif: true,
    quality: 1,
  });
  if (result.canceled) return [];
  const picked: PickedPhoto[] = [];
  // 큰 사진 여러 장을 한꺼번에 풀면 메모리가 모자랄 수 있어 한 장씩 한다. 웹은 고르는 수를 제한하지 못해 여기서 자른다
  // 여러 장은 3장씩 함께 줄인다. 한 장씩 차례로 하면 고른 뒤 화면이 오래 멈춰 있었다
  const assets = result.assets.slice(0, limit);
  for (let i = 0; i < assets.length; i += 3) {
    const batch = await Promise.all(
      assets.slice(i, i + 3).map(async (asset) => {
        // 찍은 날은 크기를 줄이기 전에 읽는다. 줄여서 다시 저장하면 촬영 정보가 지워진다
        const takenOn = await takenDateOf(asset);
        return { ...(await shrink(asset)), takenOn };
      }),
    );
    picked.push(...batch);
  }
  return picked;
}

async function shrink({ uri, width, height }: ImagePicker.ImagePickerAsset) {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  if (Platform.OS === 'web') return { uri: saved.uri, width: saved.width, height: saved.height };
  // 임시 폴더의 파일은 언제든 지워질 수 있다. 인터넷이 없어도 나중에 올릴 수 있게 앱 폴더로 옮긴다
  const dir = pendingDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const target = new File(dir, `${Crypto.randomUUID()}.jpg`);
  await new File(saved.uri).move(target);
  return { uri: new File(dir, target.name).uri, width: saved.width, height: saved.height };
}

/** 네컷 사진의 모양을 가로세로 비율로 정한다 */
export function fourCutLayoutOf(width: number, height: number): FourCutLayout {
  const ratio = height / width;
  if (ratio < 1) return 'wide';
  if (ratio < 1.9) return 'grid';
  return ratio < 2.7 ? 'tall' : 'strip';
}
