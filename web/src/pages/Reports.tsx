import { DateInput } from '../components/DateInput'
import { CompletenessCard } from '../components/Completeness'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Box, Button, ButtonBase, Card, Chip, Skeleton, Stack, Typography } from '@mui/material'
import {
  ArrowRightLeft, BarChart3, ChevronRight, Church, Cross, Droplets, Flame, Flower2, Gem, Heart, Home, Plane, Printer, UserMinus, Users, Wheat, type LucideIcon,
} from 'lucide-react'
import { api, qs } from '../api'
import { CHART_COLORS, Donut, LineChart, type Series } from '../components/charts'
import { ErrorBox } from '../components/common'
import { IconBadge, SectionTitle } from '../components/ui'
import { fmtDate, fmtDateOf } from '../format'
import { SERIF, type Accent } from '../theme'

interface Row { key: string; label: string; value: number; link: string; note?: string | null }
interface RegisterRow extends Row { title: string; total: number; undated: number }
interface Summary { from: string | null; to: string | null; ranged: boolean; people: Row[]; registers: RegisterRow[] }
interface Insights {
  byYear: ({ year: number } & Record<string, number>)[]
  ageGroups: { key: string; label: string; count: number }[]
  gender: { male: number; female: number; other: number }
}

/** Icon and colour for each line of the report. */
const LOOK: Record<string, { icon: LucideIcon; accent: Accent }> = {
  families: { icon: Home, accent: 'gold' }, members: { icon: Users, accent: 'blue' }, religious: { icon: Church, accent: 'purple' },
  transferredFamilies: { icon: Plane, accent: 'teal' }, transferredMembers: { icon: Plane, accent: 'teal' }, toTransfer: { icon: ArrowRightLeft, accent: 'coral' },
  deceased: { icon: UserMinus, accent: 'purple' },
  baptisms: { icon: Droplets, accent: 'blue' }, confirmations: { icon: Flame, accent: 'coral' }, communions: { icon: Wheat, accent: 'gold' },
  betrothals: { icon: Gem, accent: 'purple' }, marriages: { icon: Heart, accent: 'coral' }, deaths: { icon: Flower2, accent: 'purple' },
  transfers: { icon: ArrowRightLeft, accent: 'teal' }, tombs: { icon: Cross, accent: 'blue' },
}
const look = (key: string) => LOOK[key] ?? { icon: BarChart3, accent: 'blue' as Accent }

/** Series drawn in the "by year" chart (register key → label). */
const YEAR_SERIES: Series[] = [
  { key: 'baptisms', label: 'Baptisms', color: CHART_COLORS[0] },
  { key: 'communions', label: 'Holy Communions', color: CHART_COLORS[1] },
  { key: 'confirmations', label: 'Confirmations', color: CHART_COLORS[3] },
  { key: 'marriages', label: 'Marriages', color: CHART_COLORS[2] },
  { key: 'deaths', label: 'Deaths', color: CHART_COLORS[4] },
]

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The old system's Reports page: how many families, members and register entries, for all time or a date range. */
export default function ReportsPage() {
  const nav = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const { data, isLoading, error } = useQuery({
    queryKey: ['report-summary', from, to],
    queryFn: () => api.get<Summary>(`/reports/summary${qs({ from, to })}`),
    placeholderData: keepPreviousData,
  })
  const insights = useQuery({ queryKey: ['report-insights'], queryFn: () => api.get<Insights>('/reports/insights'), staleTime: 60_000 })
  const year = new Date().getFullYear()
  const n = new Date()
  const presets: { label: string; from: string; to: string }[] = [
    { label: 'All time', from: '', to: '' },
    { label: 'This year', from: `${year}-01-01`, to: `${year}-12-31` },
    { label: 'Last year', from: `${year - 1}-01-01`, to: `${year - 1}-12-31` },
    { label: 'This month', from: iso(new Date(n.getFullYear(), n.getMonth(), 1)), to: iso(new Date(n.getFullYear(), n.getMonth() + 1, 0)) },
  ]
  const period = data?.ranged ? `${from ? fmtDate(from) : 'the beginning'} to ${to ? fmtDate(to) : 'today'}` : 'all time'
  const people = (k: string) => data?.people.find((r) => r.key === k)
  const maxRegister = Math.max(1, ...(data?.registers ?? []).map((r) => r.value))
  const chartData = useMemo(() => (insights.data?.byYear ?? []).map((y) => ({ ...y, x: String(y.year) })), [insights.data])
  const g = insights.data?.gender
  const genderTotal = (g?.male ?? 0) + (g?.female ?? 0) + (g?.other ?? 0)
  const ageColors = [CHART_COLORS[2], CHART_COLORS[0], CHART_COLORS[1], CHART_COLORS[4], CHART_COLORS[5]]

  return (
    <>
      {/* hero */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ mb: 3, alignItems: { sm: 'flex-end' }, justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
          <IconBadge icon={BarChart3} accent="teal" size={58} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontFamily: SERIF, fontSize: { xs: 34, md: 44 }, fontWeight: 700, lineHeight: 1 }}>Reports</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75 }}>The parish in numbers: families, members and every register. Click any tile to open its list.</Typography>
          </Box>
        </Stack>
        <Button variant="outlined" startIcon={<Printer size={18} />} onClick={() => window.print()} disabled={!data} sx={{ flexShrink: 0 }}>Print report</Button>
      </Stack>

      {error && <ErrorBox error={error} />}

      {/* people tiles */}
      <Box sx={{ display: 'grid', gap: 2, mb: 3, gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))' }}>
        {(['families', 'members', 'religious', 'deceased', 'transferredFamilies', 'transferredMembers', 'toTransfer'] as const).map((k) => {
          const r = people(k); const l = look(k)
          return <Tile key={k} label={r?.label ?? '…'} value={r?.value} note={r?.note} icon={l.icon} accent={l.accent} loading={isLoading && !r} onClick={r ? () => nav(r.link) : undefined} />
        })}
      </Box>

      {/* date range */}
      <Card sx={{ p: 1.75, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} useFlexGap sx={{ alignItems: { md: 'center' } }}>
          <Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Register entries for</Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {presets.map((p) => {
              const on = p.from === from && p.to === to
              return <Chip key={p.label} label={p.label} clickable color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'} onClick={() => { setFrom(p.from); setTo(p.to) }} />
            })}
          </Stack>
          <Box sx={{ flex: 1 }} />
          <DateInput size="small" label="From" value={from || null} onChange={(v) => setFrom(v ?? '')} sx={{ maxWidth: 190 }} />
          <DateInput size="small" label="To" value={to || null} onChange={(v) => setTo(v ?? '')} sx={{ maxWidth: 190 }} />
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          The dates apply to the register tiles below (each entry counted by its own date: baptism date, marriage date…). Families, members and the charts are not affected.
        </Typography>
      </Card>

      {/* registers */}
      <SectionTitle>Registers <Typography component="span" color="text.secondary" sx={{ fontSize: 14, fontWeight: 500, ml: 1 }}>{period}</Typography></SectionTitle>
      <Box sx={{ display: 'grid', gap: 2, mb: 3, gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
        {isLoading && !data && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} variant="rounded" height={118} sx={{ borderRadius: '20px' }} />)}
        {data?.registers.map((r) => {
          const l = look(r.key)
          return (
            <Tile key={r.key} label={r.label} value={r.value} icon={l.icon} accent={l.accent} onClick={() => nav(r.link)}
              note={data.ranged ? `of ${r.total.toLocaleString()} in total` : null}
              warn={r.undated > 0 ? `${r.undated.toLocaleString()} without a date` : null}
              share={r.value / maxRegister} />
          )
        })}
      </Box>

      {/* charts */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '1.7fr 1fr' }, alignItems: 'start' }}>
        <Card sx={{ p: { xs: 2, md: 2.5 } }}>
          <SectionTitle>Sacraments by year</SectionTitle>
          <Typography variant="body2" color="text.secondary" sx={{ mt: -1, mb: 1.5 }}>The last 10 years. Hover over a year for the numbers; click a name below to hide or show it.</Typography>
          {insights.isLoading ? <Skeleton variant="rounded" height={260} /> : insights.error ? <ErrorBox error={insights.error} /> : (
            <>
              <LineChart data={chartData} series={YEAR_SERIES} hidden={hidden} />
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
                {YEAR_SERIES.map((sr) => {
                  const off = hidden.has(sr.key)
                  return (
                    <Chip key={sr.key} clickable size="small" variant={off ? 'outlined' : 'filled'} label={sr.label}
                      onClick={() => setHidden((h) => { const x = new Set(h); if (off) x.delete(sr.key); else x.add(sr.key); return x })}
                      icon={<Box sx={{ width: 10, height: 10, borderRadius: '50%', background: sr.color, opacity: off ? 0.35 : 1, ml: '8px !important' }} />}
                      sx={{ opacity: off ? 0.6 : 1 }} />
                  )
                })}
              </Stack>
            </>
          )}
        </Card>

        <Stack spacing={2.5}>
          <Card sx={{ p: { xs: 2, md: 2.5 } }}>
            <SectionTitle>Members by age</SectionTitle>
            {insights.isLoading ? <Skeleton variant="rounded" height={190} /> : (
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Box sx={{ flex: '0 0 46%' }}>
                  <Donut centerLabel="active members" parts={(insights.data?.ageGroups ?? []).map((a, i) => ({ label: a.label, value: a.count, color: ageColors[i] }))} />
                </Box>
                <Stack spacing={0.9} sx={{ flex: 1, minWidth: 0 }}>
                  {(insights.data?.ageGroups ?? []).map((a, i) => (
                    <Box key={a.key} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 13 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: '3px', background: ageColors[i], flexShrink: 0 }} />
                      <span style={{ flex: 1, minWidth: 0 }}>{a.label}</span><b>{a.count.toLocaleString()}</b>
                    </Box>
                  ))}
                </Stack>
              </Stack>
            )}
          </Card>
          <Card sx={{ p: { xs: 2, md: 2.5 } }}>
            <SectionTitle>Gender</SectionTitle>
            {insights.isLoading ? <Skeleton variant="rounded" height={70} /> : (
              <>
                <Box sx={{ display: 'flex', height: 16, borderRadius: 99, overflow: 'hidden', background: 'rgba(120,120,150,0.15)' }}>
                  <Box sx={{ width: `${((g?.male ?? 0) / Math.max(1, genderTotal)) * 100}%`, background: CHART_COLORS[0] }} title={`Male ${g?.male}`} />
                  <Box sx={{ width: `${((g?.female ?? 0) / Math.max(1, genderTotal)) * 100}%`, background: CHART_COLORS[3] }} title={`Female ${g?.female}`} />
                  <Box sx={{ width: `${((g?.other ?? 0) / Math.max(1, genderTotal)) * 100}%`, background: CHART_COLORS[5] }} />
                </Box>
                <Stack direction="row" spacing={2.5} useFlexGap sx={{ mt: 1.25, flexWrap: 'wrap', fontSize: 13 }}>
                  {[['Male', g?.male, CHART_COLORS[0]], ['Female', g?.female, CHART_COLORS[3]], ...((g?.other ?? 0) > 0 ? [['Not recorded', g?.other, CHART_COLORS[5]]] : [])].map(([label, v, c]) => (
                    <Box key={String(label)} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: '3px', background: String(c) }} />{String(label)} <b>{Number(v ?? 0).toLocaleString()}</b>
                      <span style={{ opacity: 0.6 }}>({Math.round((Number(v ?? 0) / Math.max(1, genderTotal)) * 100)}%)</span>
                    </Box>
                  ))}
                </Stack>
              </>
            )}
          </Card>
        </Stack>
      </Box>

      {data && data.registers.some((r) => r.undated > 0) && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5 }}>
          Some register entries have no date (the old system stored “unknown” as a placeholder). They are counted when no date range is chosen, are shown in amber on their tile, and are not part of the yearly chart.
        </Typography>
      )}

      {/* Only this copy is printed: the app itself is hidden while printing. */}
      {data && createPortal(
        <>
          <style>{`.report-print { display: none } @media print { @page { size: A4 portrait; margin: 14mm } #root { display: none !important } html, body { background: #fff !important } .report-print { display: block !important; color: #111; font-family: "Segoe UI", Arial, sans-serif } }`}</style>
          <div className="report-print">
            <h2 style={{ textAlign: 'center', margin: '0 0 2mm' }}>REPORT</h2>
            <div style={{ textAlign: 'center', fontSize: '10pt', color: '#444', marginBottom: '8mm' }}>Register entries: {period} · printed {fmtDateOf(new Date())}</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11pt' }}>
              <tbody>
                {[...data.people, ...data.registers].map((r) => (
                  <tr key={r.key}><td style={{ border: '1px solid #666', padding: '2mm 3mm' }}>{r.label}</td><td style={{ border: '1px solid #666', padding: '2mm 3mm', textAlign: 'right', width: '30mm', fontWeight: 700 }}>{r.value.toLocaleString()}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>,
        document.body,
      )}
      {/* how complete the records are (moved here from the dashboard) */}
      <Box sx={{ mt: 3 }}><CompletenessCard /></Box>
    </>
  )
}

/** One number with its icon: a clickable glass tile (families, members, a register…). */
export function Tile({ label, value, note, warn, icon, accent, loading, onClick, share }: {
  label: string; value?: number; note?: string | null; warn?: string | null; icon: LucideIcon; accent: Accent; loading?: boolean; onClick?: () => void; share?: number
}) {
  return (
    <ButtonBase onClick={onClick} disabled={!onClick} sx={(t) => ({
      display: 'block', textAlign: 'left', borderRadius: '20px', p: 2, position: 'relative', overflow: 'hidden',
      background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
      border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 10px 26px -18px rgba(30,25,60,0.45)',
      backdropFilter: 'blur(14px)', transition: 'transform .16s ease, box-shadow .16s ease',
      '&:hover': { transform: 'translateY(-2px)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 16px 30px -16px rgba(30,25,60,0.5)' },
    })}>
      <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, lineHeight: 1.3 }}>{label}</Typography>
          {loading ? <Skeleton width={70} height={44} /> : (
            <Typography sx={{ fontSize: 36, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.15, mt: 0.25 }}>{(value ?? 0).toLocaleString()}</Typography>
          )}
        </Box>
        <IconBadge icon={icon} accent={accent} size={44} />
      </Stack>
      {share !== undefined && (
        <Box sx={{ height: 5, borderRadius: 99, background: 'rgba(120,120,150,0.16)', mt: 1.25, overflow: 'hidden' }}>
          <Box sx={{ height: '100%', width: `${Math.max(2, share * 100)}%`, borderRadius: 99, background: `linear-gradient(90deg, ${ACCENT_BAR[accent][0]}, ${ACCENT_BAR[accent][1]})` }} />
        </Box>
      )}
      {note && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{note}</Typography>}
      {warn && <Typography variant="caption" sx={{ display: 'block', mt: note ? 0 : 0.75, color: '#b7791f', fontWeight: 600 }}>{warn}</Typography>}
      {onClick && <ChevronRight size={16} style={{ position: 'absolute', right: 12, bottom: 12, opacity: 0.35 }} />}
    </ButtonBase>
  )
}

const ACCENT_BAR: Record<Accent, [string, string]> = {
  gold: ['#f0bf5b', '#d38b1c'], blue: ['#6c9bff', '#3b6ef5'], teal: ['#46cdb4', '#14a38b'], coral: ['#ff8aa3', '#e85a7a'], purple: ['#a58bff', '#7c5cf2'],
}
