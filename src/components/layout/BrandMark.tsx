/**
 * The app mark: duotone basket on an emerald squircle.
 * Inline copy of /favicon.svg so the in-app brand always matches the
 * installed-app icon. Colors are fixed hexes (logos do not re-theme).
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden
      focusable="false"
    >
      <rect width="32" height="32" rx="9" fill="#1f6f4f" />
      <path
        d="M11.2 12.6a4.8 4.8 0 0 1 9.6 0"
        fill="none"
        stroke="#d6eadd"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M7.4 12.5h17.2l-1.8 9.9a2.5 2.5 0 0 1-2.46 2.05H11.66a2.5 2.5 0 0 1-2.46-2.05z"
        fill="#fffdf9"
      />
      <path
        d="M12.3 15l.75 6.7M16 15v6.7M19.7 15l-.75 6.7"
        fill="none"
        stroke="#1f6f4f"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
