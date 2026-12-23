import { useEffect, useMemo, useRef } from 'react';
import {
  ClockMeridiem,
  formatClockTime12h,
  join12hToHHMM,
  splitHHMMTo12h,
} from '../core/schedule';

const ITEM_HEIGHT = 34;
const WHEEL_PAD_Y = 6;

interface StringWheelColumnProps {
  label: string;
  items: string[];
  selectedIndex: number;
  visibleRows?: 3 | 5;
  className?: string;
  onSelectIndex: (nextIndex: number) => void;
}

function StringWheelColumn({
  label,
  items,
  selectedIndex,
  visibleRows = 3,
  className = 'flex-1',
  onSelectIndex,
}: StringWheelColumnProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);
  const padRows = Math.floor(visibleRows / 2);
  const containerHeight = visibleRows * ITEM_HEIGHT;
  const maxIndex = Math.max(0, items.length - 1);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const clampedIdx = Math.min(maxIndex, Math.max(0, selectedIndex));
    const targetTop = clampedIdx * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticRef.current = true;
      el.scrollTop = targetTop;
      const timer = window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [selectedIndex, maxIndex]);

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
      const idx = Math.min(maxIndex, Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)));
      if (idx !== selectedIndex) {
        onSelectIndex(idx);
      }
    }, 60);
  };

  const selectIndex = (nextIdx: number) => {
    const clamped = Math.min(maxIndex, Math.max(0, nextIdx));
    const el = scrollRef.current;
    if (el) {
      isProgrammaticRef.current = true;
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
      window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 220);
    }
    if (clamped !== selectedIndex) {
      onSelectIndex(clamped);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectIndex(selectedIndex - 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectIndex(selectedIndex + 1);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      selectIndex(selectedIndex - 5);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      selectIndex(selectedIndex + 5);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectIndex(maxIndex);
    }
  };

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        className="relative w-full overflow-hidden"
        style={{ height: `${containerHeight}px` }}
      >
        {/* Top/bottom fade masks matching DurationWheelPicker */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10"
          style={{
            height: `${padRows * ITEM_HEIGHT}px`,
            background: 'linear-gradient(to bottom, var(--wheel-fade), transparent)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10"
          style={{
            height: `${padRows * ITEM_HEIGHT}px`,
            background: 'linear-gradient(to top, var(--wheel-fade), transparent)',
          }}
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
          {items.map((text, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={`${label}-${text}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-label={`${text} ${label.toLowerCase()}`}
                tabIndex={-1}
                onClick={() => selectIndex(idx)}
                style={{ height: `${ITEM_HEIGHT}px` }}
                className={`flex w-full snap-center items-center justify-center font-mono tabular-nums transition-all ${
                  isSelected
                    ? 'text-base font-semibold text-[var(--text-primary)]'
                    : 'text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {text}
              </button>
            );
          })}
          <div style={{ height: `${padRows * ITEM_HEIGHT}px` }} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

interface ClockWheelPickerProps {
  label: string;
  valueHHMM: string;
  visibleRows?: 3 | 5;
  testId?: string;
  onChange: (nextHHMM: string) => void;
}

const MERIDIEMS: ClockMeridiem[] = ['AM', 'PM'];

export function ClockWheelPicker({
  label,
  valueHHMM,
  visibleRows = 3,
  testId,
  onChange,
}: ClockWheelPickerProps) {
  const { hour12, minute, meridiem } = splitHHMMTo12h(valueHHMM);
  const padRows = Math.floor(visibleRows / 2);

  const hourItems = useMemo(
    () => Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')),
    []
  );
  const minuteItems = useMemo(
    () => Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')),
    []
  );

  const hourIndex = hour12 - 1;
  const minuteIndex = minute;
  const meridiemIndex = meridiem === 'PM' ? 1 : 0;

  return (
    <div data-testid={testId} className="min-w-0">
      <div className="mb-1 flex items-baseline justify-between gap-2 px-0.5">
        <span className="text-xs font-medium text-[var(--text-muted)]">{label}</span>
        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
          {formatClockTime12h(valueHHMM)}
        </span>
      </div>

      <div
        role="group"
        aria-label={`${label} clock wheel picker`}
        className="relative rounded-xl border border-[var(--border)] bg-[var(--wheel-bg)] px-2.5 py-1.5"
      >
        {/* Shared horizontal selection highlight band behind the center row */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2.5 rounded-lg border border-[var(--border)] bg-[var(--wheel-band)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          style={{
            top: `${WHEEL_PAD_Y + padRows * ITEM_HEIGHT}px`,
            height: `${ITEM_HEIGHT}px`,
          }}
        />

        <div className="relative z-10 flex items-stretch gap-0.5">
          <StringWheelColumn
            label={`${label} hour`}
            items={hourItems}
            selectedIndex={hourIndex}
            visibleRows={visibleRows}
            onSelectIndex={(idx) =>
              onChange(join12hToHHMM(idx + 1, minute, meridiem))
            }
          />
          <span
            aria-hidden="true"
            className="flex items-center font-mono text-base font-medium text-[var(--text-faint)]"
          >
            :
          </span>
          <StringWheelColumn
            label={`${label} minute`}
            items={minuteItems}
            selectedIndex={minuteIndex}
            visibleRows={visibleRows}
            onSelectIndex={(idx) =>
              onChange(join12hToHHMM(hour12, idx, meridiem))
            }
          />
          <div className="mx-0.5 h-5 w-px shrink-0 self-center bg-[var(--border)]" aria-hidden="true" />
          <StringWheelColumn
            label={`${label} AM or PM`}
            items={MERIDIEMS}
            selectedIndex={meridiemIndex}
            visibleRows={visibleRows}
            className="w-[54px] shrink-0"
            onSelectIndex={(idx) =>
              onChange(join12hToHHMM(hour12, minute, MERIDIEMS[idx] ?? 'AM'))
            }
          />
        </div>
      </div>
    </div>
  );
}
