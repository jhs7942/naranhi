/**
 * 서버와 동기화가 끝났다는 알림.
 * 화면은 기기에 저장된 내용으로 먼저 그리고, 뒤에서 동기화가 끝나면 이 알림을 받아 한 번 더 불러온다.
 * (전에는 화면이 동기화를 최대 5초까지 기다린 뒤에 그려서, 글·사진을 올린 뒤 반영이 느렸다)
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitDataChanged() {
  for (const listener of listeners) listener();
}
