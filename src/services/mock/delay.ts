/** Simulated network latency for realistic loading states (mock only). */
export function delay(ms = 220): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
