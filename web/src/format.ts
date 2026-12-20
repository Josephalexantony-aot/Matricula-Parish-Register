const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "1953-01-13" → "13-01-1953" (the format parish registers use). */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return y && m && d ? `${d}-${m}-${y}` : iso
}

/** "1953-01-13" → "13 Jan 1953" (unambiguous, used on certificates). */
export function fmtDateLong(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso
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
