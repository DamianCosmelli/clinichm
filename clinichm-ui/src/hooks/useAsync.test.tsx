import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import useAsync from './useAsync';

describe('useAsync', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('starts loading and exposes the resolved data', async () => {
    const operation = vi.fn().mockResolvedValue([1, 2, 3]);
    const { result } = renderHook(() => useAsync(operation, []));

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.data).toEqual([1, 2, 3]);
    expect(result.current.error).toBeNull();
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('exposes the error and calls onError when the operation rejects', async () => {
    const failure = new Error('500');
    const onError = vi.fn();
    const operation = vi.fn().mockRejectedValue(failure);
    const { result } = renderHook(() => useAsync(operation, [], { onError }));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe(failure);
    expect(result.current.data).toBeNull();
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it('retry re-runs the operation and clears the previous error', async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useAsync(operation, []));

    await waitFor(() => expect(result.current.error).not.toBeNull());

    act(() => {
      result.current.retry();
    });

    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeNull();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.data).toBe('ok');
    expect(result.current.error).toBeNull();
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('re-runs the operation when a dependency changes', async () => {
    const operation = vi.fn().mockResolvedValue('primero');
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) => useAsync(() => operation(id), [id]),
      { initialProps: { id: 'a' } },
    );

    await waitFor(() => expect(result.current.data).toBe('primero'));

    operation.mockResolvedValueOnce('segundo');
    rerender({ id: 'b' });

    await waitFor(() => expect(result.current.data).toBe('segundo'));

    expect(operation).toHaveBeenCalledWith('b');
  });
});
