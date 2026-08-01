/**
 * Inline before paint to avoid light/dark flash.
 * Mirrors logic in lib/theme.ts (keep in sync).
 */
export function ThemeScript() {
  const code = `(function(){try{var k='grocery-tracker.theme';var p=localStorage.getItem(k)||'system';var d=p==='dark'||(p!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

  return (
    <script
      dangerouslySetInnerHTML={{ __html: code }}
      // Runs before body paint
      suppressHydrationWarning
    />
  );
}
