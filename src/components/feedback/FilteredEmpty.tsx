/** Compact empty message when filters/search return nothing. */
export function FilteredEmpty({ message }: { message: string }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-dashed border-line bg-surface px-4 py-10 text-center">
      <p className="text-sm text-ink-muted">{message}</p>
    </div>
  );
}
