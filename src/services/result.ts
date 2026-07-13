/**
 * Shared service result shape.
 * Implementations (mock / Supabase) must return this contract.
 * UI code should only branch on `ok` — never on storage details.
 */
export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function ok<T>(data: T): ServiceResult<T> {
  return { ok: true, data };
}

export function err<T = never>(error: string): ServiceResult<T> {
  return { ok: false, error };
}
