import { useEffect, useMemo, useRef } from 'react';
import { hmsToSeconds, splitSecondsToHms } from '../core/time';

const ITEM_HEIGHT = 38;
const WHEEL_PAD_Y = 8;

interface WheelColumnProps {
  label: string;
  unitSuffix: string;
  max: number;
  value: number;
  visibleRows: 3 | 5;
  theme: 'light' | 'dark' | 'surface';
  onChange: (nextValue: number) => void;
}

function WheelColumn({
  label,
  unitSuffix,
  max,
  value,
  visibleRows,
  theme,
  onChange,
}: WheelColumnProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);
  const padRows = Math.floor(visibleRows / 2);
  const containerHeight = visibleRows * ITEM_HEIGHT;

  const items = useMemo(
    () => Array.from({ length: max + 1 }, (_, i) => i),
    [max]
  );

  // Scroll wheel to match externally controlled value (e.g. presets or initial mount)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = value * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticRef.current = true;
      el.scrollTop = targetTop;
      const timer = window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [value]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    if (isProgrammaticRef.current) return;
    const el = scrollRef.current;
    if (!el) return;

    if (scrollTimeoutRef.current !== null) {
      window.clearTimeout(scrollTimeoutRef.current);
    }

    scrollTimeoutRef.current = window.setTimeout(() => {
      const idx = Math.min(max, Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)));
      if (idx !== value) {
        onChange(idx);
      }
    }, 60);
  };

  const selectItem = (nextVal: number) => {
    const clamped = Math.min(max, Math.max(0, nextVal));
    const el = scrollRef.current;
    if (el) {
      isProgrammaticRef.current = true;
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
      window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 220);
    }
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectItem(value - 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectItem(value + 1);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      selectItem(value - 5);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      selectItem(value + 5);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectItem(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectItem(max);
    }
  };

  const isDark = theme === 'dark';
  const isSurface = theme === 'surface';

  const topFadeStyle = isSurface
    ? {
        height: `${padRows * ITEM_HEIGHT}px`,
        background: 'linear-gradient(to bottom, var(--wheel-fade), transparent)',
      }
    : { height: `${padRows * ITEM_HEIGHT}px` };

  const bottomFadeStyle = isSurface
    ? {
        height: `${padRows * ITEM_HEIGHT}px`,
        background: 'linear-gradient(to top, var(--wheel-fade), transparent)',
      }
    : { height: `${padRows * ITEM_HEIGHT}px` };

  return (
    <div className="flex flex-1 flex-col items-center">
      <div
        className="relative w-full overflow-hidden"
        style={{ height: `${containerHeight}px` }}
      >
        {/* Top/bottom fade masks */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 z-10 ${
            isSurface
              ? ''
              : isDark
              ? 'bg-gradient-to-b from-[#1C1C1C] via-[#1C1C1C]/80 to-transparent'
              : 'bg-gradient-to-b from-[#FAFAFA] via-[#FAFAFA]/80 to-transparent'
          }`}
          style={topFadeStyle}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 ${
            isSurface
              ? ''
              : isDark
              ? 'bg-gradient-to-t from-[#1C1C1C] via-[#1C1C1C]/80 to-transparent'
              : 'bg-gradient-to-t from-[#FAFAFA] via-[#FAFAFA]/80 to-transparent'
          }`}
          style={bottomFadeStyle}
        />

        {/* Scrollable wheel drum */}
        <div
          ref={scrollRef}
          role="listbox"
          tabIndex={0}
          aria-label={label}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          className="no-scrollbar relative z-0 h-full w-full snap-y snap-mandatory overflow-y-auto overscroll-contain focus:outline-none"
        >
          <div style={{ height: `${padRows * ITEM_HEIGHT}px` }} aria-hidden="true" />
          {items.map((num) => {
            const isSelected = num === value;
            return (
              <button
                key={num}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-label={`${num} ${label.toLowerCase()}`}
                tabIndex={-1}
                onClick={() => selectItem(num)}
                style={{ height: `${ITEM_HEIGHT}px` }}
                className={`flex w-full snap-center items-center justify-center font-mono tabular-nums transition-all ${
                  isSelected
                    ? isSurface
                      ? 'text-lg font-semibold text-[var(--text-primary)] sm:text-xl'
                      : isDark
                      ? 'text-lg font-semibold text-white sm:text-xl'
                      : 'text-lg font-semibold text-[#111111] sm:text-xl'
                    : isSurface
                    ? 'text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    : isDark
                    ? 'text-sm text-[#707070] hover:text-[#A3A3A3]'
                    : 'text-sm text-[#707070] hover:text-[#111111]'
                }`}
              >
                {String(num).padStart(2, '0')}
                {isSelected && (
                  <span
                    className={`ml-1 text-xs font-sans font-medium ${
                      isSurface
                        ? 'text-[var(--text-secondary)]'
                        : isDark
                        ? 'text-[#A3A3A3]'
                        : 'text-[#525252]'
                    }`}
                  >
                    {unitSuffix}
                  </span>
                )}
              </button>
            );
          })}
          <div style={{ height: `${padRows * ITEM_HEIGHT}px` }} aria-hidden="true" />
        </div>
      </div>
      <span
        aria-hidden="true"
        className={`mt-1 text-[11px] font-medium ${
          isSurface
            ? 'text-[var(--text-muted)]'
            : isDark
            ? 'text-[#A3A3A3]'
            : 'text-[#707070]'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

interface DurationWheelPickerProps {
  valueSeconds: number;
  maxHours?: number;
  visibleRows?: 3 | 5;
  theme?: 'light' | 'dark' | 'surface';
  onChange: (totalSeconds: number) => void;
}

export function DurationWheelPicker({
  valueSeconds,
  maxHours = 8,
  visibleRows = 5,
  theme = 'light',
  onChange,
}: DurationWheelPickerProps) {
  const { hours, minutes, seconds } = splitSecondsToHms(valueSeconds);
  const clampedHours = Math.min(maxHours, hours);
  const isDark = theme === 'dark';
  const isSurface = theme === 'surface';
  const padRows = Math.floor(visibleRows / 2);

  const handleChangePart = (nextH: number, nextM: number, nextS: number) => {
    const cappedH = Math.min(maxHours, Math.max(0, nextH));
    // Enforce max total when hours reaches maxHours
    const finalM = cappedH === maxHours ? 0 : nextM;
    const finalS = cappedH === maxHours ? 0 : nextS;
    onChange(hmsToSeconds(cappedH, finalM, finalS));
  };

  return (
    <div
      role="group"
      aria-label="Duration wheel picker"
      className={`relative rounded-xl border px-3 py-2 ${
        isSurface
          ? 'border-[var(--border)] bg-[var(--wheel-bg)]'
          : isDark
          ? 'border-[#2A2A2A] bg-[#1C1C1C]'
          : 'border-[#E5E5E5] bg-[#FAFAFA]'
      }`}
    >
      {/* Shared horizontal selection highlight band behind the center row */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-3 rounded-lg border ${
          isSurface
            ? 'border-[var(--border)] bg-[var(--wheel-band)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
            : isDark
            ? 'border-[#333333] bg-[#262626]'
            : 'border-[#E5E5E5] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
        }`}
        style={{
          top: `${WHEEL_PAD_Y + padRows * ITEM_HEIGHT}px`,
          height: `${ITEM_HEIGHT}px`,
        }}
      />

      <div className="relative z-10 flex items-stretch gap-1">
        <WheelColumn
          label="Hours"
          unitSuffix="h"
          max={maxHours}
          value={clampedHours}
          visibleRows={visibleRows}
          theme={theme}
          onChange={(nextH) => handleChangePart(nextH, minutes, seconds)}
        />
        <span
          aria-hidden="true"
          className={`flex items-center pb-5 font-mono text-lg font-medium ${
            isSurface
              ? 'text-[var(--text-faint)]'
              : isDark
              ? 'text-[#707070]'
              : 'text-[#A3A3A3]'
          }`}
        >
          :
        </span>
        <WheelColumn
          label="Minutes"
          unitSuffix="m"
          max={clampedHours === maxHours ? 0 : 59}
          value={clampedHours === maxHours ? 0 : minutes}
          visibleRows={visibleRows}
          theme={theme}
          onChange={(nextM) => handleChangePart(clampedHours, nextM, seconds)}
        />
        <span
          aria-hidden="true"
          className={`flex items-center pb-5 font-mono text-lg font-medium ${
            isSurface
              ? 'text-[var(--text-faint)]'
              : isDark
              ? 'text-[#707070]'
              : 'text-[#A3A3A3]'
          }`}
        >
          :
        </span>
        <WheelColumn
          label="Seconds"
          unitSuffix="s"
          max={clampedHours === maxHours ? 0 : 59}
          value={clampedHours === maxHours ? 0 : seconds}
          visibleRows={visibleRows}
          theme={theme}
          onChange={(nextS) => handleChangePart(clampedHours, minutes, nextS)}
        />
      </div>
    </div>
  );
}
