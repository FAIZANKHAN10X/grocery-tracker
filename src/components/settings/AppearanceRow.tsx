"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { SettingsRow } from "@/components/settings/SettingsRow";
import { SegmentedControl } from "@/components/ui";
import { useTheme } from "@/contexts/ThemeProvider";
import type { ThemePreference } from "@/lib/theme";

const options = [
  { value: "system" as const, label: "System", icon: Monitor },
  { value: "light" as const, label: "Light", icon: Sun },
  { value: "dark" as const, label: "Dark", icon: Moon },
];

/**
 * Appearance preference rendered as a single settings row with an inline
 * System / Light / Dark control.
 */
export function AppearanceRow() {
  const { preference, setPreference } = useTheme();
  const activeOption = options.find((o) => o.value === preference)!;
  const ActiveIcon = activeOption.icon;

  return (
    <SettingsRow
      icon={ActiveIcon}
      label="Appearance"
      description="Match your device by default"
      right={
        <SegmentedControl
          ariaLabel="Theme"
          className="w-40"
          value={preference}
          onChange={(value) => setPreference(value as ThemePreference)}
          options={options}
        />
      }
    />
  );
}
