"use client";

import { useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { cn } from "@/utils/cn";
import { segmentThumbFrame } from "@/utils/motion";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Filter / mode control styled as segments.
 * Uses radiogroup semantics (not tabs) with the expected arrow-key
 * navigation and a roving tab stop.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  ariaLabel,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = options.findIndex((option) => option.value === value);
  // Percentage geometry only: no measurement, no layout reads, so rapid
  // selections retarget from the current computed transform.
  const thumb = segmentThumbFrame(activeIndex, options.length);

  function handleKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const count = options.length;
    if (count === 0) return;

    let next: number | null = null;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        next = (index + 1) % count;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = (index - 1 + count) % count;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    onChange(options[next].value);
    buttons.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "velto-segmented relative inline-flex w-full rounded-full bg-surface-sunken p-1",
        className,
      )}
    >
      <div aria-hidden className="pointer-events-none absolute inset-1">
        {thumb.visible ? (
          <span
            className="segmented-thumb"
            style={{ width: thumb.width, transform: thumb.transform }}
          />
        ) : null}
      </div>
      {options.map((option, index) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "relative z-10 min-h-11 min-w-0 flex-1 rounded-full px-1.5 py-1.5 text-[13px] font-semibold transition-colors duration-150 sm:text-sm",
              active ? "text-ink" : "text-ink-muted hover:text-ink",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
