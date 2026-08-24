"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { SegmentedControl } from "@/components/ui";
import { useTheme } from "@/contexts/ThemeProvider";
import type { ThemePreference } from "@/lib/theme";

const options = [
  { value: "system" as const, label: "System", icon: Monitor },
  { value: "light" as const, label: "Light", icon: Sun },
  { value: "dark" as const, label: "Dark", icon: Moon },
];

/**
 * Appearance preference as a stacked preference block: label on top,
 * full-width segmented control below. Fluid at every phone width,
 * unlike a single-line row with a fixed-width control.
 */
export function AppearanceRow() {
  const { preference, setPreference } = useTheme();
  const activeOption = options.find((o) => o.value === preference)!;
  const ActiveIcon = activeOption.icon;

  return (
    <div className="flex items-start gap-3 px-4 py-3.5 text-left">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-ink-muted">
        <ActiveIcon className="size-4" aria-hidden />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">Appearance</p>
        <p className="mt-0.5 text-xs text-ink-muted">
          Match your device by default
        </p>
        <SegmentedControl
          ariaLabel="Theme"
          className="mt-3 w-full"
          value={preference}
          onChange={(value) => setPreference(value as ThemePreference)}
          options={options}
        />
      </div>
    </div>
  );
}
