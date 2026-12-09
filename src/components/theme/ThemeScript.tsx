import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
} from "@/lib/theme";

/**
 * Inline before paint to avoid light/dark flash.
 * Mirrors logic in lib/theme.ts (keep in sync); the shared constants keep the
 * storage key and status-bar colours from drifting.
 */
export function ThemeScript() {
  const key = JSON.stringify(THEME_STORAGE_KEY);
  const light = JSON.stringify(THEME_COLORS.light);
  const dark = JSON.stringify(THEME_COLORS.dark);
  const code = `(function(){try{var k=${key};var p=localStorage.getItem(k)||'system';var d=p==='dark'||(p!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';var c=d?${dark}:${light};var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++)m[i].setAttribute('content',c);}catch(e){}})();`;

  return (
    <script
      dangerouslySetInnerHTML={{ __html: code }}
      // Runs before body paint
      suppressHydrationWarning
    />
  );
}
