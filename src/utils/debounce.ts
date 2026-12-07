export type Debounced<Args extends unknown[]> = {
  (...args: Args): void;
  cancel: () => void;
};

/**
 * Trailing-edge debounce. Only the last call within the window runs.
 * `cancel` is used by the React hook cleanup so unmount/input changes cannot
 * fire a stale update.
 */
export function debounce<Args extends unknown[]>(
  fn: (...args: Args) => void,
  delayMs: number,
): Debounced<Args> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const debounced = (...args: Args) => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, delayMs);
  };

  debounced.cancel = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  return debounced;
}
