import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { Box, ButtonBase, FormControlLabel, IconButton, Popover, Switch, Tooltip, Typography } from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import { Check, Palette as PaletteIcon, RotateCcw } from 'lucide-react'

/**
 * Light-mode colour themes (Sunset, Blue sky, Ocean) and the grayscale option.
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
  { key: 'sunset', label: 'Sunset', primary: '#c2531c', rgb: '194, 83, 28', base: '#fbf0e6',
    mesh: ['255, 205, 160', '255, 185, 170', '255, 225, 150', '255, 240, 220'], glow: ['255, 150, 90', '250, 120, 120'] },
  { key: 'sky', label: 'Blue sky', primary: '#1c7ed6', rgb: '28, 126, 214', base: '#e3f1fd',
    mesh: ['132, 196, 250', '104, 176, 245', '186, 222, 252', '232, 244, 255'], glow: ['255, 255, 255', '110, 185, 250'] },
  { key: 'ocean', label: 'Ocean', primary: '#0b72b9', rgb: '11, 114, 185', base: '#eef6fa',
    mesh: ['150, 215, 235', '150, 190, 255', '150, 235, 215', '220, 240, 250'], glow: ['90, 190, 230', '110, 160, 255'] },
]

/** The dashboard heading: logo at the left with the text beside it, or logo on top with the text centred under it. */
export type HeadingLayout = 'left' | 'top'
/** `motion`: false stops every animation (the opening animation, glows, rings, clouds, mist, floating tiles, waves). */
/** `headingChosen`: someone picked the layout on this computer (otherwise the default, Logo on top, applies). */
interface Appearance { palette: string; gray: boolean; heading: HeadingLayout; headingChosen?: boolean; motion: boolean }
const DEFAULT: Appearance = { palette: 'sky', gray: false, heading: 'top', motion: true }
const STORAGE = 'cdms.appearance'

function load(): Appearance {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as Partial<Appearance> | null
    return {
      palette: PALETTES.some((p) => p.key === v?.palette) ? v!.palette! : DEFAULT.palette,
      gray: !!v?.gray,
      // Logo on top is the default (since 1.9.0); "Logo at left" stays only where someone chose it. (The look is saved as
      // soon as the app opens, so the old default "left" was stored everywhere without anyone choosing it.)
      heading: v?.headingChosen && v.heading === 'left' ? 'left' : 'top',
      headingChosen: !!v?.headingChosen,
      motion: v?.motion !== false,
    }
  } catch { return DEFAULT }
}

export const paletteOf = (key: string) => PALETTES.find((p) => p.key === key) ?? PALETTES[0]

/** Writes the look into the page: CSS variables for the background and accent, and the flags the CSS reads. */
function apply(a: Appearance) {
  const p = paletteOf(a.palette)
  const r = document.documentElement
  r.style.setProperty('--m-base', p.base)
  p.mesh.forEach((c, i) => r.style.setProperty(`--m${i + 1}`, c))
  r.style.setProperty('--g-a', p.glow[0])
  r.style.setProperty('--g-b', p.glow[1])
  r.style.setProperty('--accent-rgb', p.rgb)
  r.dataset.palette = p.key
  if (a.gray) r.dataset.gray = 'on'; else delete r.dataset.gray
  if (a.motion) delete r.dataset.motion; else r.dataset.motion = 'off'
}

// Applied before the first paint, so the page never flashes the default colours.
if (typeof document !== 'undefined') apply(load())

interface Ctx {
  /** the colour theme the user picked (also the one shown) */
  palette: ThemePalette
  effective: ThemePalette
  gray: boolean
  setPalette: (key: string) => void
  setGray: (on: boolean) => void
  heading: HeadingLayout
  setHeading: (h: HeadingLayout) => void
  motion: boolean
  setMotion: (on: boolean) => void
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
  useLayoutEffect(() => { apply(a); localStorage.setItem(STORAGE, JSON.stringify(a)) }, [a])

  const value = useMemo<Ctx>(() => ({
    palette: paletteOf(a.palette),
    effective: paletteOf(a.palette),
    gray: a.gray,
    setPalette: (key) => setA((x) => ({ ...x, palette: key })),
    setGray: (gray) => setA((x) => ({ ...x, gray })),
    heading: a.heading,
    setHeading: (heading) => setA((x) => ({ ...x, heading, headingChosen: true })),
    motion: a.motion,
    setMotion: (motion) => setA((x) => ({ ...x, motion })),
    reset: () => setA(DEFAULT),
  }), [a])
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}

// ---------------------------------------------------------------------------------------------- mist

/**
 * Banks of mist: [top %, width vw, height vh, drift seconds, start offset s, opacity, start x vw, colour "r, g, b"?].
 * Sunset hugs the horizon, white mixed with golden yellow; Ocean layers white wisps up the screen.
 */
type Bank = [number, number, number, number, number, number, number, string?]
const GOLD = '255, 196, 70'
const MIST: Record<string, Bank[]> = {
  sunset: [
    [66, 90, 30, 72, -18, 0.55, -10], [76, 110, 28, 90, -54, 0.6, 20], [56, 70, 22, 60, -33, 0.45, 55, GOLD],
    [84, 100, 26, 81, -12, 0.62, 40], [40, 60, 18, 69, -42, 0.3, 10, GOLD], [70, 80, 24, 96, -66, 0.45, 70],
    [60, 85, 24, 64, -25, 0.42, 30, GOLD], [88, 95, 22, 78, -48, 0.5, 80, GOLD],
  ],
  ocean: [
    [10, 80, 20, 130, -40, 0.42, 5], [28, 100, 24, 160, -100, 0.4, 45], [47, 70, 20, 110, -25, 0.45, 70],
    [62, 110, 26, 150, -75, 0.5, 15], [80, 90, 24, 125, -50, 0.55, 50], [38, 60, 16, 95, -15, 0.32, 90],
  ],
}

/** Soft white mist drifting behind the glass for the Sunset and Ocean themes (light mode only; still when "reduce motion" is on; never printed). */
export function MistDecor() {
  const { effective } = useAppearance()
  const banks = MIST[effective.key]
  if (!banks) return null
  return (
    <div className="mist" aria-hidden="true">
      {banks.map(([top, w, h, dur, delay, op, x, rgb], i) => (
        <span key={`${effective.key}-${i}`} style={{ top: `${top}%`, width: `${w}vw`, height: `${h}vh`, opacity: op,
          animationDuration: `${dur}s`, animationDelay: `${delay}s`, ['--x' as string]: `${x}vw`, ...(rgb && { ['--mist' as string]: rgb }) }} />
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
  { seed: 3, top: 0, w: 860, dur: 90, delay: -24, op: 0.62, x: 8, bob: 23 },      { seed: 11, top: 14, w: 560, dur: 66, delay: -42, op: 0.5, x: 62, bob: 31 },
  { seed: 7, top: 27, w: 980, dur: 105, delay: -72, op: 0.5, x: 30, bob: 37 },    { seed: 19, top: 46, w: 620, dur: 75, delay: -9, op: 0.5, x: 78, bob: 27 },
  { seed: 5, top: 58, w: 900, dur: 96, delay: -54, op: 0.55, x: 12, bob: 41 },    { seed: 23, top: 76, w: 540, dur: 71, delay: -31, op: 0.42, x: 55, bob: 29 },
  { seed: 13, top: 8, w: 420, dur: 55, delay: -36, op: 0.4, x: 90, bob: 33 },     { seed: 29, top: 84, w: 780, dur: 101, delay: -66, op: 0.42, x: 40, bob: 35 },
]

/** The night sky (Blue sky in dark mode): faint pale-blue mist flowing past under the stars, a little faster than the day's. */
const NIGHT_MIST: Bank[] = [
  [14, 95, 22, 44, -10, 0.18, 10], [36, 120, 26, 56, -30, 0.16, 60], [58, 85, 20, 40, -18, 0.19, 30],
  [76, 110, 24, 52, -40, 0.18, 75], [90, 100, 20, 48, -25, 0.2, 45],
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
      <div className="mist night-mist" aria-hidden="true">
        {NIGHT_MIST.map(([top, w, h, dur, delay, op, x], i) => (
          <span key={i} style={{ top: `${top}%`, width: `${w}vw`, height: `${h}vh`, opacity: op,
            animationDuration: `${dur}s`, animationDelay: `${delay}s`, ['--x' as string]: `${x}vw`, ['--mist' as string]: '190, 215, 255' }} />
        ))}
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

/** Palette icon for the top bar: opens the colour theme / grayscale chooser. */
export function AppearanceButton({ buttonSx }: { buttonSx?: object }) {
  const { palette, gray, setPalette, setGray, heading, setHeading, motion, setMotion, reset } = useAppearance()
  const { mode, systemMode } = useColorScheme()
  const dark = (mode === 'system' ? systemMode : mode) === 'dark'
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Tooltip title="Colour theme">
        <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Colour theme" sx={buttonSx}><PaletteIcon size={19} /></IconButton>
      </Tooltip>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ p: 2.25, width: 350 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
            <Typography sx={{ fontWeight: 700, flex: 1 }}>Colour theme</Typography>
            <Tooltip title="Back to the default look"><IconButton size="small" onClick={reset}><RotateCcw size={15} /></IconButton></Tooltip>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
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

          {/* the dashboard heading: two layouts to choose from */}
          <Box sx={{ mt: 1.75, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Dashboard heading</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              {([['top', 'Logo on top', 'Text centred below'], ['left', 'Logo at left', 'Text beside it']] as const).map(([key, label, sub]) => {
                const on = heading === key
                return (
                  <ButtonBase key={key} onClick={() => setHeading(key)} aria-pressed={on} sx={{
                    flexDirection: 'column', alignItems: 'stretch', gap: 0.75, p: 1, borderRadius: '12px', border: '2px solid',
                    borderColor: on ? 'rgb(var(--accent-rgb))' : 'divider', background: on ? 'rgba(var(--accent-rgb), 0.08)' : 'transparent',
                  }}>
                    {/* a tiny sketch of the layout */}
                    <Box sx={{ display: 'flex', flexDirection: key === 'top' ? 'column' : 'row', alignItems: 'center', justifyContent: key === 'left' ? 'space-between' : 'center', gap: key === 'top' ? '4px' : 0.5, height: 46 }}>
                      <Box sx={{ width: key === 'top' ? 16 : 18, height: key === 'top' ? 16 : 18, borderRadius: '50%', background: 'linear-gradient(135deg, #3b6ef5, #d9962b)', flexShrink: 0 }} />
                      <Box sx={{ display: 'grid', gap: '3px', justifyItems: 'center', flex: key === 'left' ? 1 : undefined }}>
                        <Box sx={{ width: 34, height: 4, borderRadius: 2, bgcolor: 'text.secondary', opacity: 0.6 }} />
                        <Box sx={{ width: 22, height: 3, borderRadius: 2, bgcolor: '#d9962b' }} />
                        <Box sx={{ width: 28, height: 4, borderRadius: 2, bgcolor: 'text.secondary', opacity: 0.35 }} />
                      </Box>
                      {key === 'left' && <Box sx={{ width: 18, flexShrink: 0 }} />}
                    </Box>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="caption" sx={{ fontWeight: on ? 700 : 600, display: 'block', lineHeight: 1.2 }}>{label}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>{sub}</Typography>
                    </Box>
                  </ButtonBase>
                )
              })}
            </Box>
          </Box>

          {/* one switch for every animation */}
          <Box sx={{ mt: 1, pt: 1.25, borderTop: 1, borderColor: 'divider' }}>
            <FormControlLabel sx={{ m: 0, width: '100%', justifyContent: 'space-between' }} labelPlacement="start"
              control={<Switch checked={motion} onChange={(e) => setMotion(e.target.checked)} />}
              label={<Box><Typography variant="body2" sx={{ fontWeight: 600 }}>Animations</Typography><Typography variant="caption" color="text.secondary">Opening logo animation, glows, clouds, mist, floating tiles. Off: everything stays still.</Typography></Box>} />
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
