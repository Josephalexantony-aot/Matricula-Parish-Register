/**
 * Yes/No fields that cannot both be ticked, like a pair of radio buttons: ticking one clears the other.
 * Married / Divorced on a member (the server enforces the same).
 */
const PAIRS: Record<string, string> = { isMarried: 'isDivorced', isDivorced: 'isMarried' }

/** The form values with `key` set to `v`, clearing its partner when `v` is ticked. */
export function setField<T extends Record<string, unknown>>(x: T, key: string, v: unknown): T {
  const other = PAIRS[key]
  return { ...x, [key]: v, ...(v === true && other && key in PAIRS ? { [other]: false } : {}) }
}
