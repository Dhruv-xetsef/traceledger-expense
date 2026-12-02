import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';

export function useLiveQuery<T>(querier: () => Promise<T>, deps: unknown[], initialValue: T): T {
  const [data, setData] = useState<T>(initialValue);

  useEffect(() => {
    let active = true;
    const observable = liveQuery(querier);
    const sub = observable.subscribe({
      next: (val) => {
        if (active) setData(val);
      },
      error: (err) => {
        console.error('Dexie liveQuery error:', err);
      },
    });
    return () => {
      active = false;
      sub.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return data;
}
