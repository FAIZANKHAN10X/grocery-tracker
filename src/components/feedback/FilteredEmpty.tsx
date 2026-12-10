/** Compact empty message when filters/search return nothing. */
export function FilteredEmpty({ message }: { message: string }) {
  return (
    <div className="velto-note px-5 py-8">
      <p className="text-sm text-ink-muted">{message}</p>
    </div>
  );
}
