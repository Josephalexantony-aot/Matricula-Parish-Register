/** Liturgical season for a date (Roman calendar; Syro-Malabar names when the parish rite is Syro-Malabar). */

function easter(year: number): Date {
  // Anonymous Gregorian algorithm (Meeus/Jones/Butcher).
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** First Sunday of Advent: the Sunday between 27 Nov and 3 Dec. */
function adventStart(year: number) {
  const christmas = new Date(year, 11, 25)
  const sundayBefore = addDays(christmas, -(christmas.getDay() === 0 ? 7 : christmas.getDay()))
  return addDays(sundayBefore, -21)
}

export type Season = 'Advent' | 'Christmas' | 'Lent' | 'Easter' | 'Ordinary Time'

export function seasonOf(date = new Date()): Season {
  const d = day0(date)
  const y = d.getFullYear()
  const e = easter(y)
  const ashWednesday = addDays(e, -46)
  const pentecost = addDays(e, 49)
  // Christmas season runs to the Baptism of the Lord (Sunday after 6 January).
  const epiphany = new Date(y, 0, 6)
  const baptismOfLord = addDays(epiphany, 7 - epiphany.getDay())
  if (d >= adventStart(y) && d < new Date(y, 11, 25)) return 'Advent'
  if (d >= new Date(y, 11, 25) || d <= baptismOfLord) return 'Christmas'
  if (d >= ashWednesday && d < e) return 'Lent'
  if (d >= e && d <= pentecost) return 'Easter'
  return 'Ordinary Time'
}

const syroMalabar: Record<Season, string> = {
  Advent: 'Annunciation (Subara)',
  Christmas: 'Nativity',
  Lent: 'Great Fast',
  Easter: 'Resurrection',
  'Ordinary Time': 'Ordinary Time',
}

export function seasonLabel(rite: string | null | undefined, date = new Date()) {
  const s = seasonOf(date)
  return rite && /syro[\s-]?malabar/i.test(rite) ? syroMalabar[s] : s
}
