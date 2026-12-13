import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { onDataChanged } from './changes';
import { createMockRepositories } from './mock/mockRepositories';
import type { Repositories } from './repositories';
import { createSupabaseRepositories } from './supabase/supabaseRepositories';

const RepositoriesContext = createContext<Repositories | null>(null);

/** 로그인돼 있으면 Supabase 저장소를, 아니면(설정 없음) 목업 저장소를 쓴다 */
export function DataProvider({ children, repositories }: { children: ReactNode; repositories?: Repositories }) {
  const { userId } = useAuth();
  const value = useMemo(() => {
    if (repositories) return repositories;
    return supabase && userId ? createSupabaseRepositories(supabase, userId) : createMockRepositories();
  }, [repositories, userId]);
  return <RepositoriesContext.Provider value={value}>{children}</RepositoriesContext.Provider>;
}

export function useRepositories(): Repositories {
  const repos = useContext(RepositoriesContext);
  if (!repos) throw new Error('useRepositories must be used inside <DataProvider>');
  return repos;
}

/**
 * 저장소 호출 결과를 상태로 들고 있는 작은 훅.
 * - reload(): 다시 불러오라고 알리기만 한다 (화면에 돌아왔을 때)
 * - refresh(): 다 불러올 때까지 기다릴 수 있다 (당겨서 새로고침)
 * - 앱이 뒤에 있다가 앞으로 오면 알아서 다시 불러온다
 */
export function useQuery<T>(load: (repos: Repositories) => Promise<T>, deps: unknown[] = []) {
  const repos = useRepositories();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(undefined);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    load(repos).then(
      (v) => {
        if (!alive) return;
        setData(v);
        setError(undefined);
      },
      (e) => alive && setError(e),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repos, version, ...deps]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // 뒤에서 서버 동기화가 끝나면 새로 받은 내용으로 다시 그린다
  useEffect(() => onDataChanged(reload), [reload]);

  // 앱을 다시 열었을 때 상대가 그사이 남긴 내용을 반영한다
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const refresh = async () => {
    try {
      setData(await load(repos));
      setError(undefined);
    } catch (e) {
      setError(e);
    }
  };

  return { data, error, loading: data === undefined && !error, reload, refresh, setData };
}
