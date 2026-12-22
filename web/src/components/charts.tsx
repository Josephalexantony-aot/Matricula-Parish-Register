import { useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'

/** Colours used for chart series (match the app's icon-badge accents). */
export const CHART_COLORS = ['#3b6ef5', '#e0a22b', '#14a38b', '#e85a7a', '#7c5cf2', '#8a8fa8']

export interface Series { key: string; label: string; color: string }

/** A rounded upper limit for an axis: 7 → 8, 130 → 150, 2,300 → 2,500. */
function niceMax(v: number) {
  if (v <= 4) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p
  return v
}

/**
 * Line chart with soft area under each line, gridlines, and a hover guide that lists every series for the year under the pointer.
 * Drawn in SVG (no chart library), so it stays small and prints cleanly.
 */
export function LineChart({ data, series, hidden }: { data: ({ x: string } & Record<string, number | string>)[]; series: Series[]; hidden: Set<string> }) {
  const W = 680, H = 280, L = 40, R = 14, T = 14, B = 30
  const ref = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const shown = series.filter((s) => !hidden.has(s.key))
  const max = niceMax(Math.max(1, ...data.flatMap((d) => shown.map((s) => Number(d[s.key]) || 0))))
  const xAt = (i: number) => L + (data.length <= 1 ? 0 : (i * (W - L - R)) / (data.length - 1))
  const yAt = (v: number) => T + (1 - v / max) * (H - T - B)
  const ticks = [0, 1, 2, 3, 4].map((i) => (max * i) / 4)

  function onMove(e: React.MouseEvent) {
    const box = ref.current!.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * W
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(((x - L) / (W - L - R)) * (data.length - 1)))))
  }

  return (
    <Box ref={ref} sx={{ position: 'relative', width: '100%' }} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Sacraments by year" style={{ display: 'block' }}>
        <defs>
          {shown.map((s) => (
            <linearGradient key={s.key} id={`area-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.22" /><stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={yAt(t)} y2={yAt(t)} stroke="currentColor" strokeOpacity={t === 0 ? 0.25 : 0.1} strokeDasharray={t === 0 ? undefined : '3 5'} />
            <text x={L - 8} y={yAt(t) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{Math.round(t).toLocaleString()}</text>
          </g>
        ))}
        {data.map((d, i) => (
          <text key={d.x} x={xAt(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity={hover === i ? 0.95 : 0.6} fontWeight={hover === i ? 700 : 400}>{d.x}</text>
        ))}
        {hover !== null && <line x1={xAt(hover)} x2={xAt(hover)} y1={T} y2={H - B} stroke="currentColor" strokeOpacity="0.25" />}
        {shown.map((s) => {
          const pts = data.map((d, i) => [xAt(i), yAt(Number(d[s.key]) || 0)] as const)
          const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
          return (
            <g key={s.key}>
              <path d={`${line} L${xAt(data.length - 1)},${yAt(0)} L${xAt(0)},${yAt(0)} Z`} fill={`url(#area-${s.key})`} />
              <path d={line} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={hover === i ? 5 : 3} fill="#fff" stroke={s.color} strokeWidth="2" />)}
            </g>
          )
        })}
      </svg>
      {hover !== null && data[hover] && (
        <Box sx={(t) => ({
          position: 'absolute', top: 8, left: `${(xAt(hover) / W) * 100}%`, transform: hover > data.length / 2 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)',
          pointerEvents: 'none', px: 1.5, py: 1, borderRadius: '12px', minWidth: 150, zIndex: 2,
          background: t.palette.mode === 'dark' ? 'rgba(20,26,48,0.95)' : 'rgba(255,255,255,0.96)', color: t.palette.text.primary,
          border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(30,25,60,0.1)'}`, boxShadow: '0 10px 28px -10px rgba(0,0,0,0.35)',
        })}>
          <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', mb: 0.25 }}>{data[hover].x}</Typography>
          {shown.map((s) => (
            <Box key={s.key} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 12.5 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
              <span style={{ flex: 1 }}>{s.label}</span><b>{(Number(data[hover][s.key]) || 0).toLocaleString()}</b>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

/** Ring chart with the total in the middle. */
export function Donut({ parts, centerLabel }: { parts: { label: string; value: number; color: string }[]; centerLabel: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0)
  const R = 54, C = 2 * Math.PI * R
  let acc = 0
  return (
    <svg viewBox="0 0 160 160" width="100%" style={{ maxWidth: 190, display: 'block' }} role="img" aria-label={centerLabel}>
      <circle cx="80" cy="80" r={R} fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="16" />
      {total > 0 && parts.filter((p) => p.value > 0).map((p) => {
        const len = (p.value / total) * C, gap = parts.filter((x) => x.value > 0).length > 1 ? 2.5 : 0
        const el = <circle key={p.label} cx="80" cy="80" r={R} fill="none" stroke={p.color} strokeWidth="16" strokeLinecap="butt"
          strokeDasharray={`${Math.max(0, len - gap)} ${C - Math.max(0, len - gap)}`} strokeDashoffset={-acc} transform="rotate(-90 80 80)"><title>{`${p.label}: ${p.value.toLocaleString()}`}</title></circle>
        acc += len
        return el
      })}
      <text x="80" y="78" textAnchor="middle" fontSize="24" fontWeight="800" fill="currentColor">{total.toLocaleString()}</text>
      <text x="80" y="97" textAnchor="middle" fontSize="10.5" fill="currentColor" opacity="0.65">{centerLabel}</text>
    </svg>
  )
}
