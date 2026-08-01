"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { Card } from "@/components/ui";
import { useTheme } from "@/contexts/ThemeProvider";
import type { ThemePreference } from "@/lib/theme";
import { cn } from "@/utils/cn";

const options: {
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/**
 * Settings-only appearance control (Light / Dark / System).
 */
export function ThemeSection() {
  const { preference, setPreference } = useTheme();

  return (
    <Card className="space-y-3 text-left">
      <div>
        <p className="text-sm font-medium text-ink">Appearance</p>
        <p className="mt-1 text-xs text-ink-muted">
          Choose light, dark, or match your device. Default follows the system.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Theme"
        className="grid grid-cols-3 gap-2"
      >
        {options.map((opt) => {
          const Icon = opt.icon;
          const active = preference === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPreference(opt.value)}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-lg)] border px-2 py-3 text-xs font-semibold transition-colors",
                active
                  ? "border-brand-600 bg-brand-50 text-brand-800"
                  : "border-line bg-surface-muted text-ink-muted hover:border-line-strong hover:text-ink",
              )}
            >
              <Icon className="size-4" aria-hidden strokeWidth={active ? 2.25 : 1.75} />
              {opt.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
