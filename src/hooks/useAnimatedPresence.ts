import { useEffect, useRef, useState } from 'react';

export function useAnimatedPresence<T = boolean>(
  value: T,
  exitDurationMs: number = 340
): {
  shouldRender: boolean;
  isExiting: boolean;
  displayValue: T;
} {
  const isOpen = Boolean(value);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isExiting, setIsExiting] = useState(false);
  const cachedValueRef = useRef<T>(value);

  if (isOpen) {
    cachedValueRef.current = value;
  }

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsExiting(false);
      return;
    }

    if (!shouldRender) return;

    setIsExiting(true);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
      setIsExiting(false);
    }, exitDurationMs);

    return () => window.clearTimeout(timer);
  }, [isOpen, shouldRender, exitDurationMs]);

  return {
    shouldRender,
    isExiting,
    displayValue: isOpen ? value : cachedValueRef.current,
  };
}
