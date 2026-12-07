/**
 * Latest-request gate for async UI loads.
 *
 * Each new load takes a token. A response may only update state while its
 * token is still current, so a slow search cannot overwrite a newer one.
 */
export type RequestGate = {
  begin: () => number;
  isCurrent: (token: number) => boolean;
};

export function createRequestGate(): RequestGate {
  let current = 0;
  return {
    begin() {
      current += 1;
      return current;
    },
    isCurrent(token) {
      return token === current;
    },
  };
}
