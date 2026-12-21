/**
 * The church year, worked out from the date (nothing is stored).
 * Easter is calculated with the standard (Gregorian) formula; Syro-Malabar and Latin parishes keep the same Easter.
 * Names follow the parish's rite (Settings → Rite). The sub-seasons of the long summer months of the Syro-Malabar
 * calendar (Apostles, Summer, Elijah–Cross–Moses) are not mapped: they are shown as Ordinary Time.
 */

export type SeasonKey = 'advent' | 'christmas' | 'lent' | 'holyWeek' | 'easter' | 'pentecost' | 'ordinary'

/** Looks (palettes) a season can use. Gaudete Sunday and Good Friday/Holy Saturday have their own. */
export type SeasonTheme = SeasonKey | 'gaudete' | 'goodFriday'

export interface ChurchSeason {
  key: SeasonKey
  /** which look to use (see appearance.tsx) */
  theme: SeasonTheme
  /** season name for the parish's rite, e.g. "Great Fast" */
  name: string
  /** "Week 3", "Palm Sunday" … */
  detail: string | null
  /** short greeting for the dashboard */
  greeting: string | null
  /** the same greeting in Malayalam, where one is well known */
  greetingMl: string | null
  /** lit candles of the Advent wreath (0 outside Advent) */
  candles: number
}

// ---------------------------------------------------------------------------------------------- dates

/** Easter Sunday (anonymous Gregorian algorithm — Meeus/Jones/Butcher). */
export function easter(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** whole days from b to a (DST-safe) */
const diffDays = (a: Date, b: Date) => Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000)

/** First Sunday of Advent: the Sunday four weeks before Christmas (between 27 Nov and 3 Dec). */
export function adventStart(year: number): Date {
  const christmas = new Date(year, 11, 25)
  const sundayBefore = addDays(christmas, -(christmas.getDay() === 0 ? 7 : christmas.getDay()))
  return addDays(sundayBefore, -21)
}

export const isSyroMalabar = (rite: string | null | undefined) => !!rite && /syro[\s-]?malabar/i.test(rite)

// ---------------------------------------------------------------------------------------------- the season

export function churchSeason(date: Date = new Date(), rite?: string | null): ChurchSeason {
  const d = day0(date)
  const y = d.getFullYear()
  const sm = isSyroMalabar(rite)
  const name = (latin: string, syro: string) => (sm ? syro : latin)
  const make = (key: SeasonKey, theme: SeasonTheme, seasonName: string, detail: string | null, greeting: string | null, greetingMl: string | null = null, candles = 0): ChurchSeason =>
    ({ key, theme, name: seasonName, detail, greeting, greetingMl, candles })

  const e = easter(y)
  const k = diffDays(d, e)                       // days from Easter Sunday (negative = before)

  // ---- Easter cycle
  if (k === 49) return make('pentecost', 'pentecost', 'Pentecost', 'Pentecost Sunday', 'Come, Holy Spirit! Blessed Pentecost.')
  if (k >= 0 && k <= 48) {
    const week = Math.floor(k / 7) + 1
    return make('easter', 'easter', name('Easter', 'Resurrection'), k === 0 ? 'Easter Sunday' : `Week ${week} of 7`,
      k === 0 ? 'He is risen! Alleluia! Happy Easter.' : 'Christ is risen — Easter blessings.', k === 0 ? 'ഈസ്റ്റർ ആശംസകൾ' : null)
  }
  if (k >= -7 && k <= -1) {
    const detail = ['Palm Sunday', 'Monday of Holy Week', 'Tuesday of Holy Week', 'Wednesday of Holy Week', 'Holy Thursday', 'Good Friday', 'Holy Saturday'][k + 7]
    const greeting = k === -7 ? 'Hosanna! Palm Sunday — we welcome the King.' : k === -3 ? 'Holy Thursday — the Lord’s Supper.'
      : k === -2 ? 'Good Friday — we adore the Cross.' : k === -1 ? 'Holy Saturday — we wait in silence and hope.' : 'Holy Week — we walk with the Lord.'
    return make('holyWeek', k >= -2 ? 'goodFriday' : 'holyWeek', name('Holy Week', 'Passion Week'), detail, greeting)
  }
  // Lent starts on Ash Wednesday (Latin); the Syro-Malabar Great Fast starts on the Monday 48 days before Easter.
  const lentStart = sm ? -48 : -46
  if (k >= lentStart - (sm ? 1 : 0) && k < -7) {
    if (sm && k === -49) return make('lent', 'lent', 'Great Fast', 'Pethratha Sunday', 'Pethratha — the Great Fast begins tomorrow.')
    const since = k - lentStart
    const week = Math.floor(since / 7) + 1
    const detail = !sm && k === -46 ? 'Ash Wednesday' : `Week ${week}`
    return make('lent', 'lent', name('Lent', 'Great Fast'), detail, !sm && k === -46 ? 'Ash Wednesday — turn back to the Lord.' : name('A prayerful and fruitful Lent.', 'A blessed Great Fast.'))
  }

  // ---- Christmas cycle
  const m = d.getMonth() + 1, dom = d.getDate()
  if ((m === 12 && dom >= 25) || (m === 1 && dom <= 6)) {
    const detail = m === 12 && dom === 25 ? 'Christmas Day' : m === 1 && dom === 6 ? 'Epiphany' : null
    return make('christmas', 'christmas', name('Christmas', 'Nativity'), detail, m === 1 && dom === 6 ? 'Epiphany — the Lord is revealed to all nations.' : 'Merry Christmas! Glory to God in the highest.', 'ക്രിസ്മസ് ആശംസകൾ')
  }
  const advent = adventStart(y)
  if (d >= advent && m === 12 && dom <= 24) {
    const week = Math.min(4, Math.floor(diffDays(d, advent) / 7) + 1)
    const gaudete = d.getDay() === 0 && week === 3
    return make('advent', gaudete ? 'gaudete' : 'advent', name('Advent', 'Annunciation (Subara)'),
      gaudete ? 'Gaudete Sunday' : `Week ${week} of 4`,
      gaudete ? 'Gaudete Sunday — rejoice, the Lord is near!' : 'Blessed Advent — the Lord is near.', null, week)
  }
  if (d >= advent && m === 11) {   // Advent starts on 27–30 November in some years
    const week = Math.floor(diffDays(d, advent) / 7) + 1
    return make('advent', 'advent', name('Advent', 'Annunciation (Subara)'), `Week ${week} of 4`, 'Blessed Advent — the Lord is near.', null, week)
  }

  return make('ordinary', 'ordinary', 'Ordinary Time', null, null)
}

/** Kept for older callers: the season's name for the rite. */
export const seasonLabel = (rite: string | null | undefined, date = new Date()) => churchSeason(date, rite).name

/** A typical day of the given look this year, used to preview a season (name, week, greeting, candles) from the picker. */
export function previewSeason(theme: SeasonTheme, rite?: string | null, year = new Date().getFullYear()): ChurchSeason {
  const e = easter(year)
  const date = {
    advent: addDays(adventStart(year), 8),          // Monday of week 2 (two candles)
    gaudete: addDays(adventStart(year), 14),        // Gaudete Sunday
    christmas: new Date(year, 11, 25),
    lent: addDays(e, -30),
    holyWeek: addDays(e, -5),
    goodFriday: addDays(e, -2),
    easter: e,
    pentecost: addDays(e, 49),
    ordinary: new Date(year, 7, 15),
  }[theme]
  return churchSeason(date, rite)
}
