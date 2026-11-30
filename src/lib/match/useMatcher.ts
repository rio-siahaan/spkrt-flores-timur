import { useCallback, useEffect, useRef, useState } from 'react';
import type { MatchResult } from './engine';

type WorkerMessage =
  | { type: 'building' }
  | { type: 'progress'; done: number; total: number }
  | { type: 'result'; results: MatchResult[] }
  | { type: 'error'; message: string };

interface Pending {
  resolve: (results: MatchResult[]) => void;
  reject: (error: Error) => void;
  onProgress?: (done: number, total: number) => void;
}

export function useMatcher(masterVersi: string | undefined) {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('./matcher.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === 'building') {
        setBuilding(true);
        return;
      }
      if (message.type === 'progress') {
        pendingRef.current?.onProgress?.(message.done, message.total);
        return;
      }
      if (message.type === 'result') {
        setBuilding(false);
        setError(null);
        const pending = pendingRef.current;
        pendingRef.current = null;
        pending?.resolve(message.results);
        return;
      }
      if (message.type === 'error') {
        setBuilding(false);
        setError(message.message);
        const pending = pendingRef.current;
        pendingRef.current = null;
        pending?.reject(new Error(message.message));
      }
    };

    worker.onerror = (event) => {
      const message = event.message || 'Worker pencocokan mengalami kesalahan.';
      setBuilding(false);
      setError(message);
      const pending = pendingRef.current;
      pendingRef.current = null;
      pending?.reject(new Error(message));
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
      const pending = pendingRef.current;
      pendingRef.current = null;
      pending?.reject(new Error('Pencocokan dibatalkan.'));
    };
  }, [masterVersi]);

  const match = useCallback(
    (items: string[], onProgress?: (done: number, total: number) => void) => {
      return new Promise<MatchResult[]>((resolve, reject) => {
        const worker = workerRef.current;
        if (!worker) {
          reject(new Error('Worker pencocokan belum siap.'));
          return;
        }
        pendingRef.current = { resolve, reject, onProgress };
        worker.postMessage({ type: 'match', items });
      });
    },
    [],
  );

  return { match, building, error };
}
