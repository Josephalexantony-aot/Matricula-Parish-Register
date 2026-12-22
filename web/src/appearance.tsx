import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { Box, ButtonBase, FormControlLabel, IconButton, MenuItem, Popover, Switch, TextField, Tooltip, Typography } from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import { Check, Palette as PaletteIcon, RotateCcw } from 'lucide-react'
import { churchSeason, previewSeason, type ChurchSeason, type SeasonTheme } from './liturgy'

/**
 * Light-mode colour themes, the church-season look and the grayscale option.
 * Dark mode is deliberately NOT affected by any of this: it keeps its own look (see index.css, `html.dark`).
 * Choices are remembered per browser, like the light/dark switch.
 */
export interface ThemePalette {
  key: string
  label: string
  /** accent colour of buttons, links and highlights (light mode) */
  primary: string
  /** the same accent as "r, g, b", for shadows and glows */
  rgb: string
  /** page background colour under the gradient */
  base: string
  /** four gradient blobs: top-left, top-right, bottom-right, bottom-left, as "r, g, b" */
  mesh: [string, string, string, string]
  /** the two slowly drifting glows, as "r, g, b" */
  glow: [string, string]
}

export const PALETTES: ThemePalette[] = [
  { key: 'champagne', label: 'Champagne', primary: '#4f46e5', rgb: '79, 70, 229', base: '#f7f3ec',
    mesh: ['246, 214, 160', '160, 205, 255', '205, 185, 255', '255, 236, 214'], glow: ['246, 197, 107', '170, 150, 255'] },
  { key: 'ocean', label: 'Ocean', primary: '#0b72b9', rgb: '11, 114, 185', base: '#eef6fa',
    mesh: ['150, 215, 235', '150, 190, 255', '150, 235, 215', '220, 240, 250'], glow: ['90, 190, 230', '110, 160, 255'] },
  { key: 'rose', label: 'Rose', primary: '#be3a68', rgb: '190, 58, 104', base: '#fbf1f3',
    mesh: ['250, 190, 205', '235, 200, 250', '255, 215, 190', '255, 235, 240'], glow: ['240, 130, 160', '200, 150, 240'] },
  { key: 'forest', label: 'Forest', primary: '#1b7f55', rgb: '27, 127, 85', base: '#f0f5ee',
    mesh: ['190, 225, 185', '170, 225, 215', '235, 235, 175', '245, 245, 225'], glow: ['110, 190, 130', '90, 190, 180'] },
  { key: 'sunset', label: 'Sunset', primary: '#c2531c', rgb: '194, 83, 28', base: '#fbf0e6',
    mesh: ['255, 205, 160', '255, 185, 170', '255, 225, 150', '255, 240, 220'], glow: ['255, 150, 90', '250, 120, 120'] },
  { key: 'sky', label: 'Blue sky', primary: '#1c7ed6', rgb: '28, 126, 214', base: '#e3f1fd',
    mesh: ['132, 196, 250', '104, 176, 245', '186, 222, 252', '232, 244, 255'], glow: ['255, 255, 255', '110, 185, 250'] },
]

/** Liturgical colours, softened to match the glass look. Ordinary Time has none: it uses the chosen colour theme. */
export const SEASON_PALETTES: Record<Exclude<SeasonTheme, 'ordinary'>, ThemePalette> = {
  advent: { key: 'advent', label: 'Advent', primary: '#6b3fa0', rgb: '107, 63, 160', base: '#f3eefa',
    mesh: ['205, 180, 240', '170, 160, 235', '235, 190, 225', '240, 230, 250'], glow: ['150, 110, 215', '210, 140, 210'] },
  gaudete: { key: 'gaudete', label: 'Gaudete (rose)', primary: '#b5477a', rgb: '181, 71, 122', base: '#fbeef4',
    mesh: ['250, 195, 215', '230, 185, 240', '255, 215, 205', '255, 238, 245'], glow: ['235, 130, 170', '215, 150, 235'] },
  christmas: { key: 'christmas', label: 'Christmas', primary: '#b3282d', rgb: '179, 40, 45', base: '#fbf6ec',
    mesh: ['246, 214, 150', '190, 225, 200', '250, 190, 190', '255, 245, 225'], glow: ['240, 190, 90', '200, 70, 70'] },
  lent: { key: 'lent', label: 'Lent / Great Fast', primary: '#5b4a8a', rgb: '91, 74, 138', base: '#f1eff4',
    mesh: ['200, 190, 225', '185, 190, 215', '215, 200, 220', '235, 232, 240'], glow: ['150, 135, 190', '170, 170, 200'] },
  holyWeek: { key: 'holyWeek', label: 'Holy Week', primary: '#9b2335', rgb: '155, 35, 53', base: '#f6eeee',
    mesh: ['230, 190, 195', '210, 185, 205', '225, 200, 190', '245, 235, 235'], glow: ['190, 90, 100', '160, 120, 150'] },
  goodFriday: { key: 'goodFriday', label: 'Good Friday', primary: '#4a4a55', rgb: '74, 74, 85', base: '#eeeeef',
    mesh: ['205, 205, 210', '195, 195, 205', '210, 200, 205', '235, 235, 238'], glow: ['150, 150, 160', '170, 160, 170'] },
  easter: { key: 'easter', label: 'Easter', primary: '#9a6a0a', rgb: '154, 106, 10', base: '#fcf8ec',
    mesh: ['255, 236, 170', '200, 230, 250', '235, 245, 200', '255, 250, 235'], glow: ['245, 200, 90', '160, 215, 245'] },
  pentecost: { key: 'pentecost', label: 'Pentecost', primary: '#c0392b', rgb: '192, 57, 43', base: '#fbf0ea',
    mesh: ['255, 190, 150', '255, 170, 150', '255, 215, 150', '255, 240, 225'], glow: ['255, 120, 70', '255, 170, 60'] },
}

/** What the "Seasonal look" setting can be: follow the church year, switch it off, or show one season (to preview it). */
export type SeasonMode = 'auto' | 'off' | Exclude<SeasonTheme, 'ordinary'>
export const SEASON_CHOICES: { value: SeasonMode; label: string }[] = [
  { value: 'auto', label: 'Automatic — follow the church year' },
  { value: 'off', label: 'Off — always use my colour theme' },
  { value: 'advent', label: 'Preview: Advent' },
  { value: 'gaudete', label: 'Preview: Gaudete Sunday' },
  { value: 'christmas', label: 'Preview: Christmas' },
  { value: 'lent', label: 'Preview: Lent / Great Fast' },
  { value: 'holyWeek', label: 'Preview: Holy Week' },
  { value: 'goodFriday', label: 'Preview: Good Friday' },
  { value: 'easter', label: 'Preview: Easter' },
  { value: 'pentecost', label: 'Preview: Pentecost' },
]

/** Fonts for the seasonal wishes ("Blessed Advent…"). All are bundled with the app, so they work offline. Malayalam uses a matching Malayalam face. */
export const WISH_FONTS = [
  { key: 'script', label: 'Script', en: '"Great Vibes", cursive', ml: '"Chilanka", "Nirmala UI", sans-serif', size: 34, weight: 400 },
  { key: 'handwritten', label: 'Handwritten', en: '"Dancing Script", cursive', ml: '"Chilanka", "Nirmala UI", sans-serif', size: 28, weight: 600 },
  { key: 'classic', label: 'Classic italic', en: '"Playfair Display", Georgia, serif', ml: '"Manjari", "Nirmala UI", sans-serif', size: 24, weight: 600 },
  { key: 'plain', label: 'Plain', en: 'inherit', ml: '"Nirmala UI", "Noto Sans Malayalam", sans-serif', size: 16, weight: 650 },
] as const
export type WishFont = (typeof WISH_FONTS)[number]['key']

interface Appearance { palette: string; gray: boolean; season: SeasonMode; decor: boolean; wishFont: WishFont }
const DEFAULT: Appearance = { palette: 'champagne', gray: false, season: 'auto', decor: true, wishFont: 'script' }
const STORAGE = 'matricula.appearance'
const RITE_STORAGE = 'matricula.rite'

function load(): Appearance {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as Partial<Appearance> | null
    return {
      palette: PALETTES.some((p) => p.key === v?.palette) ? v!.palette! : DEFAULT.palette,
      gray: !!v?.gray,
      season: SEASON_CHOICES.some((c) => c.value === v?.season) ? v!.season! : DEFAULT.season,
      decor: v?.decor ?? DEFAULT.decor,
      wishFont: WISH_FONTS.some((f) => f.key === v?.wishFont) ? v!.wishFont! : DEFAULT.wishFont,
    }
  } catch { return DEFAULT }
}

export const paletteOf = (key: string) => PALETTES.find((p) => p.key === key) ?? PALETTES[0]
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` }

/** The season whose look applies right now, and which palette that gives. */
function effectiveLook(a: Appearance, rite: string | null): { season: ChurchSeason; palette: ThemePalette; seasonal: boolean } {
  const today = churchSeason(new Date(), rite)
  const forced = a.season !== 'auto' && a.season !== 'off'
  // A previewed season shows its name, week and greeting too, so the whole look can be judged.
  const season = forced ? previewSeason(a.season as SeasonTheme, rite) : today
  const theme: SeasonTheme | null = a.season === 'off' ? null : forced ? (a.season as SeasonTheme) : today.theme
  if (theme && theme !== 'ordinary') return { season, palette: SEASON_PALETTES[theme], seasonal: true }
  return { season, palette: paletteOf(a.palette), seasonal: false }
}

/** Writes the look into the page: CSS variables for the background and accent, and the flags the CSS reads. */
function apply(a: Appearance, look: { palette: ThemePalette; seasonal: boolean }, seasonKey: string) {
  const p = look.palette
  const r = document.documentElement
  r.style.setProperty('--m-base', p.base)
  p.mesh.forEach((c, i) => r.style.setProperty(`--m${i + 1}`, c))
  r.style.setProperty('--g-a', p.glow[0])
  r.style.setProperty('--g-b', p.glow[1])
  r.style.setProperty('--accent-rgb', p.rgb)
  r.dataset.palette = p.key
  if (a.gray) r.dataset.gray = 'on'; else delete r.dataset.gray
  r.dataset.season = look.seasonal ? seasonKey : 'none'
}

// Applied before the first paint, so the page never flashes the default colours.
if (typeof document !== 'undefined') {
  const a = load()
  const rite = localStorage.getItem(RITE_STORAGE)
  const look = effectiveLook(a, rite)
  apply(a, look, a.season === 'auto' || a.season === 'off' ? look.season.theme : a.season)
}

interface Ctx {
  /** the colour theme the user picked */
  palette: ThemePalette
  /** the palette actually shown now (a church-season look overrides the picked theme) */
  effective: ThemePalette
  /** true while a church-season look is replacing the picked theme */
  seasonal: boolean
  /** today's church season */
  season: ChurchSeason
  seasonMode: SeasonMode
  decor: boolean
  wishFont: WishFont
  gray: boolean
  setWishFont: (f: WishFont) => void
  setPalette: (key: string) => void
  setGray: (on: boolean) => void
  setSeasonMode: (m: SeasonMode) => void
  setDecor: (on: boolean) => void
  /** the parish's rite (Settings), which names the seasons */
  setRite: (rite: string | null) => void
  reset: () => void
}
const AppearanceContext = createContext<Ctx | null>(null)

export function useAppearance() {
  const v = useContext(AppearanceContext)
  if (!v) throw new Error('useAppearance outside AppearanceProvider')
  return v
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [a, setA] = useState<Appearance>(load)
  const [rite, setRiteState] = useState<string | null>(() => localStorage.getItem(RITE_STORAGE))
  const [today, setToday] = useState(dayKey)
  // The season can change while the app stays open overnight.
  useEffect(() => {
    const id = setInterval(() => setToday(dayKey()), 10 * 60 * 1000)
    return () => clearInterval(id)
  }, [])
  const look = useMemo(() => effectiveLook(a, rite), [a, rite, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const seasonKey = a.season === 'auto' || a.season === 'off' ? look.season.theme : a.season
  useLayoutEffect(() => { apply(a, look, seasonKey); localStorage.setItem(STORAGE, JSON.stringify(a)) }, [a, look, seasonKey])

  const value = useMemo<Ctx>(() => ({
    palette: paletteOf(a.palette),
    effective: look.palette,
    seasonal: look.seasonal,
    season: look.season,
    seasonMode: a.season,
    decor: a.decor,
    wishFont: a.wishFont,
    setWishFont: (wishFont) => setA((x) => ({ ...x, wishFont })),
    gray: a.gray,
    setPalette: (key) => setA((x) => ({ ...x, palette: key })),
    setGray: (gray) => setA((x) => ({ ...x, gray })),
    setSeasonMode: (season) => setA((x) => ({ ...x, season })),
    setDecor: (decor) => setA((x) => ({ ...x, decor })),
    setRite: (r) => { setRiteState(r); if (r) localStorage.setItem(RITE_STORAGE, r); else localStorage.removeItem(RITE_STORAGE) },
    reset: () => setA(DEFAULT),
  }), [a, look])
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}

// ---------------------------------------------------------------------------------------------- decorations

const STAR = 'M5 0 L6.1 3.9 L10 5 L6.1 6.1 L5 10 L3.9 6.1 L0 5 L3.9 3.9Z'
const DECOR: Partial<Record<string, { mode: 'fall' | 'rise' | 'twinkle'; color: string; count: number }>> = {
  christmas: { mode: 'fall', color: '#d9a63a', count: 44 },
  easter: { mode: 'rise', color: '#e0b43a', count: 38 },
  pentecost: { mode: 'rise', color: '#ef6a3a', count: 34 },
  advent: { mode: 'twinkle', color: '#8a63c4', count: 30 },
  gaudete: { mode: 'twinkle', color: '#d0629a', count: 30 },
}

/** Soft seasonal ornaments behind the glass (light mode only; hidden in dark mode, in print and by "reduce motion"). */
export function SeasonDecor() {
  const { seasonal, decor, season } = useAppearance()
  const key = season.theme
  const spec = seasonal && decor ? DECOR[key] : undefined
  const items = useMemo(() => {
    if (!spec) return []
    // Fixed pseudo-random numbers, so the scatter is the same on every visit (no layout jumping).
    const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
    const twinkle = spec.mode === 'twinkle'
    return Array.from({ length: spec.count }, (_, i) => ({
      left: twinkle ? 2 + rnd(i, 1) * 95 : (i * 61.8 + 6) % 98,
      y: twinkle ? 3 + rnd(i, 2) * 90 : (i * 53 + 7) % 90,
      size: twinkle ? 8 + Math.round(rnd(i, 3) * 16) : 8 + ((i * 7) % 5) * 4 + (i % 4 === 0 ? 5 : 0),
      // Twinkling stars: each has its own slow cycle (7-16 s) and a random start, so they never blink together.
      dur: twinkle ? 7 + rnd(i, 4) * 9 : 18 + ((i * 7) % 16),
      delay: twinkle ? -rnd(i, 5) * 16 : -((i * 3.7) % 26),
      dx: ((i % 2) * 2 - 1) * (20 + ((i * 11) % 60)),
      op: 0.3 + ((i * 13) % 32) / 100,
    }))
  }, [spec])
  if (!spec) return null
  return (
    <div className={`season-decor ${spec.mode}`} style={{ color: spec.color }} aria-hidden="true">
      {items.map((s, i) => (
        <span key={i} style={{ left: `${s.left}%`, ['--y' as string]: `${s.y}%`, width: s.size, height: s.size, opacity: s.op,
          animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s`, ['--dx' as string]: `${s.dx}px` }}>
          <svg viewBox="0 0 10 10" width="100%" height="100%"><path d={STAR} fill="currentColor" /></svg>
        </span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------- clouds

/** Twinkling stars for the night sky (Blue sky theme in dark mode). Fixed pseudo-random positions, so the sky is the same on every visit. */
const STARS = Array.from({ length: 96 }, (_, i) => {
  const r = (k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
  const big = r(5) > 0.9
  return { x: r(1) * 100, y: r(2) * 100, size: big ? 2.6 + r(3) * 1.4 : 1 + r(3) * 1.3, dur: 2.8 + r(4) * 5, delay: -r(6) * 8, op: 0.45 + r(7) * 0.5, big }
})

/**
 * Soft white clouds that drift slowly across the Blue sky theme (light mode; still when "reduce motion" is on; never printed).
 * Each cloud is built from a couple of dozen puffs of different sizes (taller in the middle, flat underneath), roughened with
 * fractal noise and softened, with a faintly blue-grey underside, so no two look alike. They also bob gently as they drift.
 */
const CLOUDS = [
  { seed: 3, top: 0, w: 860, dur: 150, delay: -40, op: 0.62, x: 8, bob: 23 },     { seed: 11, top: 14, w: 560, dur: 110, delay: -70, op: 0.5, x: 62, bob: 31 },
  { seed: 7, top: 27, w: 980, dur: 175, delay: -120, op: 0.5, x: 30, bob: 37 },   { seed: 19, top: 46, w: 620, dur: 125, delay: -15, op: 0.5, x: 78, bob: 27 },
  { seed: 5, top: 58, w: 900, dur: 160, delay: -90, op: 0.55, x: 12, bob: 41 },   { seed: 23, top: 76, w: 540, dur: 118, delay: -52, op: 0.42, x: 55, bob: 29 },
  { seed: 13, top: 8, w: 420, dur: 92, delay: -60, op: 0.4, x: 90, bob: 33 },     { seed: 29, top: 84, w: 780, dur: 168, delay: -110, op: 0.42, x: 40, bob: 35 },
]

function cloudShape(seed: number) {
  let st = seed * 7919 + 104729
  const rnd = () => { st = (st * 9301 + 49297) % 233280; return st / 233280 }
  const puffs: { x: number; y: number; r: number }[] = []
  const n = 18 + Math.floor(rnd() * 8)
  for (let i = 0; i < n; i++) {
    const t = (i + rnd() * 0.8) / n
    const dome = Math.sin(Math.PI * Math.min(1, t))                       // tall in the middle, low at the ends
    const r = 14 + dome * (24 + rnd() * 26) * (0.6 + rnd() * 0.8)
    puffs.push({ x: 44 + t * 312 + (rnd() - 0.5) * 34, y: 116 - r * (0.55 + rnd() * 0.5) - (rnd() - 0.3) * 12, r })
  }
  for (let i = 0; i < 5; i++) puffs.push({ x: 24 + rnd() * 352, y: 98 + rnd() * 24, r: 7 + rnd() * 12 })   // small wisps
  return { puffs, freq: 0.012 + rnd() * 0.01, scale: 30 + rnd() * 16, blur: 7 + rnd() * 4, base: 120 + rnd() * 90 }
}

function Cloud({ c, i }: { c: (typeof CLOUDS)[number]; i: number }) {
  const sh = useMemo(() => cloudShape(c.seed), [c.seed])
  const id = `cloud-${i}`
  return (
    <div className="sky-cloud" style={{ top: `${c.top}%`, opacity: c.op, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s`, ['--x' as string]: `${c.x}vw` }}>
      <svg className="sky-cloud-bob" viewBox="0 0 400 160" width={c.w} height={c.w * 0.4} style={{ animationDuration: `${c.bob}s`, animationDelay: `${-i * 4}s` }}>
        <defs>
          <filter id={`${id}-f`} x="-30%" y="-60%" width="160%" height="220%">
            <feTurbulence type="fractalNoise" baseFrequency={`${sh.freq} ${sh.freq * 1.7}`} numOctaves="3" seed={c.seed} result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale={sh.scale} xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feGaussianBlur in="rough" stdDeviation={sh.blur} />
          </filter>
          <filter id={`${id}-s`} x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="14" /></filter>
          <filter id={`${id}-h`} x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="20" /></filter>
        </defs>
        {/* faintly blue-grey underside, then the white body */}
        <g fill="#bcd3ee" opacity="0.35" filter={`url(#${id}-s)`} transform="translate(4 12)">
          <ellipse cx="200" cy="118" rx={150 + sh.base * 0.1} ry="18" />
          {sh.puffs.filter((_, k) => k % 2 === 0).map((p, k) => <circle key={k} cx={p.x} cy={p.y + p.r * 0.35} r={p.r * 0.9} />)}
        </g>
        <g fill="#ffffff" opacity="0.55" filter={`url(#${id}-h)`}>
          {sh.puffs.map((p, k) => <circle key={k} cx={p.x} cy={p.y} r={p.r * 1.35} />)}
        </g>
        <g fill="#ffffff" filter={`url(#${id}-f)`}>
          <ellipse cx="200" cy="116" rx="158" ry="15" />
          {sh.puffs.map((p, k) => <circle key={k} cx={p.x} cy={p.y} r={p.r} />)}
        </g>
      </svg>
    </div>
  )
}

export function SkyClouds() {
  const { effective } = useAppearance()
  if (effective.key !== 'sky') return null
  return (
    <>
      <div className="sky-clouds" aria-hidden="true">
        {CLOUDS.map((c, i) => <Cloud key={i} c={c} i={i} />)}
      </div>
      <div className="sky-stars" aria-hidden="true">
        {STARS.map((st, i) => (
          <span key={i} className={st.big ? 'sky-star big' : 'sky-star'}
            style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.size, height: st.size, animationDuration: `${st.dur}s`, animationDelay: `${st.delay}s`, ['--o' as string]: st.op }} />
        ))}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------------------------- picker

/** Little round preview of a palette's background gradient. */
function Swatch({ p, size = 44 }: { p: ThemePalette; size?: number }) {
  const [a, b, c, d] = p.mesh
  return (
    <Box sx={{
      width: size, height: size, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.9)', flexShrink: 0,
      boxShadow: '0 3px 10px -3px rgba(0,0,0,0.3)',
      background: `radial-gradient(70% 70% at 15% 15%, rgb(${a}), transparent 70%), radial-gradient(70% 70% at 85% 15%, rgb(${b}), transparent 70%), radial-gradient(80% 80% at 85% 90%, rgb(${c}), transparent 70%), rgb(${d})`,
      position: 'relative',
    }}>
      <Box sx={{ position: 'absolute', right: 2, bottom: 2, width: size * 0.3, height: size * 0.3, borderRadius: '50%', background: p.primary, border: '2px solid #fff' }} />
    </Box>
  )
}

/** Palette icon for the top bar: opens the colour theme / season / grayscale chooser. */
export function AppearanceButton({ buttonSx }: { buttonSx?: object }) {
  const { palette, seasonal, season, seasonMode, decor, gray, wishFont, setWishFont, setPalette, setGray, setSeasonMode, setDecor, reset } = useAppearance()
  const preview = seasonMode !== 'auto' && seasonMode !== 'off'
  const { mode, systemMode } = useColorScheme()
  const dark = (mode === 'system' ? systemMode : mode) === 'dark'
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Tooltip title="Colour theme & church season">
        <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Colour theme" sx={buttonSx}><PaletteIcon size={19} /></IconButton>
      </Tooltip>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ p: 2.25, width: 350 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
            <Typography sx={{ fontWeight: 700, flex: 1 }}>Colour theme</Typography>
            <Tooltip title="Back to the default look"><IconButton size="small" onClick={reset}><RotateCcw size={15} /></IconButton></Tooltip>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, opacity: seasonal ? 0.55 : 1 }}>
            {PALETTES.map((p) => {
              const on = p.key === palette.key
              return (
                <ButtonBase key={p.key} onClick={() => setPalette(p.key)} aria-pressed={on} sx={{
                  flexDirection: 'column', gap: 0.75, py: 1.1, borderRadius: '14px', border: '2px solid', borderColor: on ? `rgb(${p.rgb})` : 'transparent',
                  background: on ? `rgba(${p.rgb}, 0.08)` : 'transparent', position: 'relative', transition: 'background .15s ease',
                  '&:hover': { background: `rgba(${p.rgb}, 0.10)` },
                }}>
                  <Swatch p={p} />
                  <Typography variant="caption" sx={{ fontWeight: on ? 700 : 500 }}>{p.label}</Typography>
                  {on && <Box sx={{ position: 'absolute', top: 5, right: 5, width: 18, height: 18, borderRadius: '50%', display: 'grid', placeItems: 'center', background: p.primary, color: '#fff' }}><Check size={12} strokeWidth={3} /></Box>}
                </ButtonBase>
              )
            })}
          </Box>
          {seasonal && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>A church-season look is showing now, so your colour theme is on hold. Set “Seasonal look” to Off to use it.</Typography>}

          <Box sx={{ mt: 1.75, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Seasonal look</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              {preview ? 'Previewing' : 'Today'}: <b>{season.name}</b>{season.detail ? ` · ${season.detail}` : ''}. Colours and decorations follow the church year (Ordinary Time uses your colour theme).
            </Typography>
            <TextField select value={seasonMode} onChange={(e) => setSeasonMode(e.target.value as SeasonMode)}>
              {SEASON_CHOICES.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
            </TextField>
            <FormControlLabel sx={{ m: 0, mt: 0.5, width: '100%', justifyContent: 'space-between' }} labelPlacement="start" disabled={seasonMode === 'off'}
              control={<Switch size="small" checked={decor} onChange={(e) => setDecor(e.target.checked)} />}
              label={<Typography variant="body2">Seasonal decorations</Typography>} />
            <TextField select size="small" fullWidth label="Greeting font" value={wishFont} onChange={(e) => setWishFont(e.target.value as WishFont)} sx={{ mt: 1.25 }}>
              {WISH_FONTS.map((f) => (
                <MenuItem key={f.key} value={f.key}>
                  <span style={{ fontFamily: f.en, fontSize: Math.min(f.size, 26), fontWeight: f.weight }}>Blessed Advent</span>
                  <span style={{ marginLeft: 10, opacity: 0.6, fontSize: 12 }}>{f.label}</span>
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Box sx={{ mt: 1, pt: 1.25, borderTop: 1, borderColor: 'divider' }}>
            <FormControlLabel sx={{ m: 0, width: '100%', justifyContent: 'space-between' }} labelPlacement="start"
              control={<Switch checked={gray} onChange={(e) => setGray(e.target.checked)} />}
              label={<Box><Typography variant="body2" sx={{ fontWeight: 600 }}>Grayscale</Typography><Typography variant="caption" color="text.secondary">Removes all colours</Typography></Box>} />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>
            {dark ? 'In dark mode only Blue sky changes the look (a night sky with stars); the other choices show in light mode.' : 'Applies to light mode. Dark mode keeps its own look, except Blue sky, which becomes a night sky. Printouts never change.'}
          </Typography>
        </Box>
      </Popover>
    </>
  )
}
