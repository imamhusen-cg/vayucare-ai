import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAnimatedNumber } from './useAnimatedNumber';

describe('useAnimatedNumber Hook', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('initializes with the target value', () => {
    const { result } = renderHook(() => useAnimatedNumber(100));
    expect(result.current).toBe(100);
  });

  it('renders numeric values accurately', () => {
    const { result } = renderHook(() => useAnimatedNumber(250, 300, 0));
    expect(result.current).toBe(250);
  });

  it('respects decimal precision on initialization', () => {
    const { result } = renderHook(() => useAnimatedNumber(4.25, 300, 1));
    expect(result.current).toBe(4.25);
  });

  it('snaps immediately when duration <= 0 and ignores NaN targets', () => {
    const { result, rerender } = renderHook(
      ({ target, duration }) => useAnimatedNumber(target, duration, 0),
      { initialProps: { target: 50, duration: 0 } }
    );
    expect(result.current).toBe(50);

    act(() => {
      rerender({ target: 120, duration: 0 });
    });
    expect(result.current).toBe(120);

    act(() => {
      rerender({ target: Number.NaN, duration: 0 });
    });
    expect(result.current).toBe(120);
  });

  it('animates smoothly over positive duration via requestAnimationFrame', () => {
    let now = 0;
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      return window.setTimeout(() => {
        now += 150;
        cb(now);
      }, 16);
    });
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      clearTimeout(id);
    });

    const { result, rerender, unmount } = renderHook(
      ({ target }) => useAnimatedNumber(target, 300, 0),
      { initialProps: { target: 0 } }
    );
    expect(result.current).toBe(0);

    act(() => {
      rerender({ target: 100 });
    });

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe(100);

    unmount();
    rafSpy.mockRestore();
    cancelSpy.mockRestore();
  });
});
