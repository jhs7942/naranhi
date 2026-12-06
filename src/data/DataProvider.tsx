import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { createMockRepositories } from './mock/mockRepositories';
import type { Repositories } from './repositories';

const RepositoriesContext = createContext<Repositories | null>(null);

export function DataProvider({ children, repositories }: { children: ReactNode; repositories?: Repositories }) {
  const value = useMemo(() => repositories ?? createMockRepositories(), [repositories]);
  return <RepositoriesContext.Provider value={value}>{children}</RepositoriesContext.Provider>;
}

export function useRepositories(): Repositories {
  const repos = useContext(RepositoriesContext);
  if (!repos) throw new Error('useRepositories must be used inside <DataProvider>');
  return repos;
}

/** 저장소 호출 결과를 상태로 들고 있는 작은 훅. reload()로 다시 불러온다. */
export function useQuery<T>(load: (repos: Repositories) => Promise<T>, deps: unknown[] = []) {
  const repos = useRepositories();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(undefined);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    load(repos).then(
      (v) => alive && setData(v),
      (e) => alive && setError(e),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repos, version, ...deps]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading: data === undefined && !error, reload, setData };
}
