export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "grocery-tracker.theme";

/** Must match the canvas tokens in index.css and the viewport metadata. */
export const THEME_COLORS = {
  light: "#f2f2f7",
  dark: "#000000",
} as const;

export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function isThemePreference(value: string): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function getStoredTheme(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw && isThemePreference(raw)) return raw;
  } catch {
    // ignore
  }
  return "system";
}

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "light" || preference === "dark") return preference;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/** Apply resolved theme to <html> and theme-color meta. */
export function applyThemeClass(resolved: "light" | "dark"): void {
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;

  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length > 0) {
    const color = THEME_COLORS[resolved];
    metas.forEach((meta) => meta.setAttribute("content", color));
  }
}

export function persistTheme(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // ignore
  }
}
