const two = (n: number) => String(n).padStart(2, '0')

/** "1953-01-13" → "13-01-1953": the one date format used everywhere in the app (the format parish registers use). */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return y && m && d ? `${d}-${m}-${y}` : iso
}

/** A Date (or timestamp string) → "13-01-1953" in local time. */
export function fmtDateOf(v: Date | string | number | null | undefined): string {
  if (v == null || v === '') return ''
  const d = v instanceof Date ? v : new Date(v)
  return isNaN(d.getTime()) ? '' : `${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()}`
}

/** A timestamp → "13-01-1953 14:05" (24-hour, local time). */
export function fmtDateTime(v: Date | string | number | null | undefined): string {
  if (v == null || v === '') return ''
  const d = v instanceof Date ? v : new Date(v)
  return isNaN(d.getTime()) ? '' : `${fmtDateOf(d)} ${two(d.getHours())}:${two(d.getMinutes())}`
}

export function age(iso: string | null | undefined): number | null {
  if (!iso) return null
  const b = new Date(iso)
  const now = new Date()
  let a = now.getFullYear() - b.getFullYear()
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a--
  return a
}

export const genderLabel = (g: string | null | undefined) => (g === 'M' ? 'Male' : g === 'F' ? 'Female' : '')

export const statusLabel: Record<string, string> = {
  Active: 'Active',
  Deceased: 'Deceased',
  TransferredOut: 'Transferred out',
  MarriedOut: 'Married out',
  TempTransferred: 'Temporarily transferred',
  ToTransfer: 'To be transferred',
}

export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
