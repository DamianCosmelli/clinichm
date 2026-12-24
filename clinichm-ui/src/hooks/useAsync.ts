import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';

export interface UseAsyncOptions {
  onError?: (error: unknown) => void;
}

export interface UseAsyncResult<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

const toError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

const useAsync = <T>(
  operation: () => Promise<T>,
  deps: DependencyList = [],
  options: UseAsyncOptions = {},
): UseAsyncResult<T> => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const operationRef = useRef(operation);
  const onErrorRef = useRef(options.onError);

  operationRef.current = operation;
  onErrorRef.current = options.onError;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    Promise.resolve()
      .then(() => operationRef.current())
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(toError(cause));
          setLoading(false);
          onErrorRef.current?.(cause);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dependencias del llamador + reintento
  }, [...deps, attempt]);

  const retry = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  return { data, loading, error, retry };
};

export default useAsync;
