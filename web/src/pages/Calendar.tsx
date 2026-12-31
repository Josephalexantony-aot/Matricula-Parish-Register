import { useEffect, useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowUpToLine } from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { createPortal } from 'react-dom'
import {
  Box, Button, Card, CardContent, Chip, Divider, FormControlLabel, IconButton, Link, Stack, Switch, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material'
import PrevIcon from '@mui/icons-material/ChevronLeft'
import NextIcon from '@mui/icons-material/ChevronRight'
import TodayIcon from '@mui/icons-material/TodayOutlined'
import PrintIcon from '@mui/icons-material/PrintOutlined'
import { api, qs } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { fmtDateOf, todayIso } from '../format'
import { DateInput } from '../components/DateInput'

export interface CalendarItem {
  kind: 'birthday' | 'wedding' | 'death' | 'ordination' | 'profession' | 'event' | string
  title: string
  subtitle: string | null
  years: number | null
  module: string
  id: string
  link: string
  /** for the printed list */
  house?: string | null
  phone?: string | null
}
export interface CalendarDay { date: string; items: CalendarItem[] }
interface CalendarResponse { from: string; to: string; days: CalendarDay[] }

const KINDS: Record<string, { label: string; color: 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'default' }> = {
  event: { label: 'Event', color: 'primary' },
  birthday: { label: 'Birthday', color: 'success' },
  wedding: { label: 'Wedding anniversary', color: 'secondary' },
  death: { label: 'Death anniversary', color: 'default' },
  ordination: { label: 'Ordination anniversary', color: 'info' },
  profession: { label: 'Profession anniversary', color: 'info' },
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
const dayLabel = (s: string) => `${parse(s).toLocaleDateString('en-GB', { weekday: 'long' })}, ${fmtDateOf(parse(s))}`

function useCalendar(from: string, to: string) {
  return useQuery({
    queryKey: ['calendar', from, to],
    queryFn: () => api.get<CalendarResponse>(`/calendar${qs({ from, to })}`),
  })
}

function yearsText(it: CalendarItem) {
  if (it.years == null || it.kind === 'event') return null
  if (it.kind === 'birthday') return it.years === 0 ? 'born' : `${it.years} yrs`
  return it.years === 0 ? 'today' : `${it.years} yrs`
}

function ItemRow({ it }: { it: CalendarItem }) {
  const k = KINDS[it.kind] ?? { label: it.kind, color: 'default' as const }
  const yrs = yearsText(it)
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.5 }}>
      <Chip size="small" label={k.label} color={k.color} variant="outlined" sx={{ minWidth: 92 }} />
      <Box sx={{ minWidth: 0 }}>
        <Link component={RouterLink} to={it.link} underline="hover">{it.title}</Link>
        {yrs && <Typography component="span" variant="body2" sx={{ ml: 1, fontWeight: 600 }}>{yrs}</Typography>}
        {it.subtitle && <Typography variant="body2" color="text.secondary" noWrap>{it.subtitle}</Typography>}
      </Box>
    </Stack>
  )
}

function DayCard({ day, today }: { day: CalendarDay; today: string }) {
  return (
    <Card sx={{ mb: 2, breakInside: 'avoid' }}>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: day.date === today ? 700 : 500 }}>
          {dayLabel(day.date)}{day.date === today && <Chip size="small" label="Today" color="primary" sx={{ ml: 1 }} />}
        </Typography>
        <Divider sx={{ my: 1 }} />
        {day.items.length === 0
          ? <Typography variant="body2" color="text.secondary">Nothing recorded for this day.</Typography>
          : day.items.map((it) => <ItemRow key={`${it.kind}-${it.id}-${it.years}`} it={it} />)}
      </CardContent>
    </Card>
  )
}

/** One colour for every selected filter (the theme's accent); unselected ones stay plain. */
const selSx = {
  '&.Mui-selected': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.main' },
  '&.Mui-selected:hover': { bgcolor: 'primary.dark', color: 'primary.contrastText' },
}
const toggleSx = { '& .MuiToggleButton-root': { py: 0.4, px: 1.25, fontSize: 12.5, fontWeight: 600, textTransform: 'none', ...selSx } }
const chipSx = { height: 26, fontSize: 11.5, fontWeight: 700, borderRadius: '8px', borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent' }
/** Selected: the filled accent chip (MUI darkens it a little on hover, the text stays readable); not selected: a plain outline. */
const chipProps = (on: boolean) => ({ color: on ? 'primary' as const : 'default' as const, variant: on ? 'filled' as const : 'outlined' as const })

/** Parish today / Month, at the start of the filter panel. */
function ViewToggle({ view, setView }: { view: 'today' | 'month'; setView: (v: 'today' | 'month') => void }) {
  return (
    <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)} sx={toggleSx}>
      <ToggleButton value="today">Parish today</ToggleButton>
      <ToggleButton value="month">Month</ToggleButton>
    </ToggleButtonGroup>
  )
}

type Range = { from: string; to: string; mode: 'today' | 'week' | 'year' | 'month' | 'upcoming' | 'custom'; month?: number }
const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const UPCOMING = 10
/** The kinds that can be chosen (events are not part of this list). */
const kindOrder = Object.keys(KINDS).filter((k) => k !== 'event')

/** What the occasion reads like in the list and on paper: "Birthday · 45 years", "Wedding anniversary · 25 years". */
function occasion(it: CalendarItem) {
  const k = KINDS[it.kind]?.label ?? it.kind
  if (it.years == null || it.kind === 'event') return it.kind === 'event' ? `Event${it.subtitle ? ` · ${it.subtitle}` : ''}` : k
  if (it.years === 0) return it.kind === 'birthday' ? 'Born' : k
  return `${k} · ${it.years} year${it.years === 1 ? '' : 's'}`
}

/**
 * "Parish Today": birthdays, anniversaries and events, filtered by dates (From – To, a month, this year, the coming week or
 * the next 10) and by kind; the result can be printed as a plain list (date, name, house, phone if wanted, occasion).
 */
function ParishToday({ today, viewToggle }: { today: string; viewToggle: React.ReactNode }) {
  const year = Number(today.slice(0, 4))
  // opens on today only; This week / This year / a month / Upcoming are a click away
  const [range, setRange] = useState<Range>({ from: today, to: today, mode: 'today' })
  const [kinds, setKinds] = useState<string[]>(kindOrder)
  const [withPhone, setWithPhone] = useState(true)
  // "Upcoming 10" looks a year ahead and keeps the first ten
  const query = range.mode === 'upcoming' ? { from: today, to: addDays(today, 365) } : range
  const cal = useCalendar(query.from, query.to)
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<{ parishName: string; churchName: string | null; place: string | null }>('/settings') })

  const rows = useMemo(() => {
    const all = (cal.data?.days ?? []).flatMap((d) => d.items.filter((it) => kinds.includes(it.kind)).map((it) => ({ date: d.date, it })))
    return range.mode === 'upcoming' ? all.slice(0, UPCOMING) : all
  }, [cal.data, kinds, range.mode])
  const days = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const r of rows) map.set(r.date, [...(map.get(r.date) ?? []), r.it])
    return [...map.entries()].map(([date, items]) => ({ date, items }))
  }, [rows])

  const setMonth = (m: number) => {
    const y = Number((range.mode === 'month' ? range.from : today).slice(0, 4)) || year
    setRange({ from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)), mode: 'month', month: m })
  }
  const toggleKind = (k: string) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]))
  const period = range.mode === 'upcoming' ? `the next ${UPCOMING}` : `${fmtDateOf(parse(query.from))} to ${fmtDateOf(parse(query.to))}`
  const what = kinds.length === kindOrder.length ? 'Birthdays and anniversaries' : kinds.map((k) => KINDS[k]?.label ?? k).join(', ')
  const parish = settings.data ? [settings.data.churchName || settings.data.parishName, settings.data.place].filter(Boolean).join(', ') : ''

  return (
    <>
      {/* ---- filters: one compact panel */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
            {viewToggle}
            <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
            <DateInput size="small" label="From" value={range.mode === 'upcoming' ? today : range.from} sx={{ width: 165 }}
              onChange={(v) => v && setRange((r) => ({ from: v, to: r.mode === 'upcoming' ? addDays(v, 7) : (r.to < v ? v : r.to), mode: 'custom' }))} />
            <DateInput size="small" label="To" value={range.mode === 'upcoming' ? addDays(today, 365) : range.to} sx={{ width: 165 }}
              onChange={(v) => v && setRange((r) => ({ from: r.mode === 'upcoming' ? today : (r.from > v ? v : r.from), to: v, mode: 'custom' }))} />
            <ToggleButtonGroup size="small" exclusive value={['today', 'week', 'year', 'upcoming'].includes(range.mode) ? range.mode : null} sx={toggleSx}
              onChange={(_, v) => {
                if (v === 'today') setRange({ from: today, to: today, mode: 'today' })
                if (v === 'week') setRange({ from: today, to: addDays(today, 7), mode: 'week' })
                if (v === 'year') setRange({ from: `${year}-01-01`, to: `${year}-12-31`, mode: 'year' })
                if (v === 'upcoming') setRange({ from: today, to: addDays(today, 365), mode: 'upcoming' })
              }}>
              <ToggleButton value="today">Today</ToggleButton>
              <ToggleButton value="week">This week</ToggleButton>
              <ToggleButton value="year">This year</ToggleButton>
              <ToggleButton value="upcoming">Upcoming {UPCOMING}</ToggleButton>
            </ToggleButtonGroup>
            <Box sx={{ flex: 1 }} />
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              {cal.isLoading ? 'Looking…' : `${rows.length.toLocaleString()} ${rows.length === 1 ? 'entry' : 'entries'}`}
            </Typography>
            <Tooltip title="Include phone numbers in the printed list">
              <FormControlLabel sx={{ m: 0 }} control={<Switch size="small" checked={withPhone} onChange={(e) => setWithPhone(e.target.checked)} />}
                label={<Typography variant="caption" sx={{ fontWeight: 600 }}>Phone</Typography>} />
            </Tooltip>
            <Button size="small" variant="contained" startIcon={<PrintIcon fontSize="small" />} disabled={rows.length === 0} onClick={() => window.print()}>Print list</Button>
          </Stack>
          <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center', flexWrap: 'wrap', mt: 1.25 }} useFlexGap>
            {MONTH_SHORT.map((label, m) => {
              const on = range.mode === 'month' && range.month === m
              return <Chip key={label} label={label} size="small" clickable {...chipProps(on)} onClick={() => setMonth(m)} sx={{ ...chipSx, minWidth: 44 }} />
            })}
          </Stack>
          <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center', flexWrap: 'wrap', mt: 1 }} useFlexGap>
            {kindOrder.map((k) => {
              const on = kinds.includes(k)
              return <Chip key={k} label={KINDS[k].label} size="small" clickable {...chipProps(on)} onClick={() => toggleKind(k)} sx={chipSx} />
            })}
          </Stack>
        </CardContent>
      </Card>

      {/* ---- the result, day by day */}
      {cal.isLoading ? <Loading /> : cal.error ? <ErrorBox error={cal.error} /> : days.length === 0
        ? <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>Nothing for these dates and kinds.</Typography>
        : days.map((d) => <DayCard key={d.date} day={d} today={today} />)}

      {/* ---- what is printed: a plain list, not the screen */}
      <PrintList title={what} period={period} parish={parish} rows={rows} withPhone={withPhone} />
    </>
  )
}

function PrintList({ title, period, parish, rows, withPhone }: {
  title: string; period: string; parish: string; rows: { date: string; it: CalendarItem }[]; withPhone: boolean
}) {
  const cell: React.CSSProperties = { border: '1px solid #666', padding: '1.6mm 2mm', fontSize: '10pt', verticalAlign: 'top', textAlign: 'left' }
  return createPortal(
    <>
      <style>{`
        .parish-today-print { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          #root { display: none !important; }
          .parish-today-print { display: block !important; color: #111; background: #fff; font-family: "Segoe UI", "Nirmala UI", Arial, sans-serif; }
          html, body { background: #fff !important; }
        }
      `}</style>
      <div className="parish-today-print">
        <div style={{ textAlign: 'center', marginBottom: '5mm' }}>
          {parish && <div style={{ fontSize: '14pt', fontWeight: 700 }}>{parish}</div>}
          <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>{title}</div>
          <div style={{ fontSize: '9.5pt', color: '#444', marginTop: '0.5mm' }}>{period} · {rows.length} {rows.length === 1 ? 'entry' : 'entries'} · printed {fmtDateOf(new Date())}</div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#ececec' }}>
              <th style={{ ...cell, width: '13%' }}>Date</th>
              <th style={cell}>Name</th>
              <th style={{ ...cell, width: '20%' }}>House</th>
              {withPhone && <th style={{ ...cell, width: '16%' }}>Phone</th>}
              <th style={{ ...cell, width: '26%' }}>Celebrates</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ date, it }, i) => (
              <tr key={`${date}-${it.kind}-${it.id}-${i}`} style={{ breakInside: 'avoid' }}>
                <td style={cell}>{fmtDateOf(parse(date))}</td>
                <td style={{ ...cell, fontWeight: 600 }}>{it.title}</td>
                <td style={cell}>{it.house ?? ''}</td>
                {withPhone && <td style={cell}>{it.phone ?? ''}</td>}
                <td style={cell}>{occasion(it)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>,
    document.body,
  )
}

function MonthView({ today, viewToggle }: { today: string; viewToggle: React.ReactNode }) {
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const [selected, setSelected] = useState<string | null>(today)
  const [y, m] = month.split('-').map(Number)
  const first = `${month}-01`
  const last = iso(new Date(y, m, 0))
  const cal = useCalendar(first, last)
  const byDate = useMemo(() => new Map((cal.data?.days ?? []).map((d) => [d.date, d])), [cal.data])

  const shift = (n: number) => { const d = new Date(y, m - 1 + n, 1); setMonth(iso(d).slice(0, 7)); setSelected(null) }
  const lead = new Date(y, m - 1, 1).getDay()
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => iso(new Date(y, m - 1, i + 1)))]
  const sel = selected ? byDate.get(selected) : undefined

  return (
    <>
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
            {viewToggle}
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
            <IconButton size="small" onClick={() => shift(-1)} aria-label="Previous month"><PrevIcon /></IconButton>
            <Typography sx={{ minWidth: 150, textAlign: 'center', fontWeight: 700 }}>{MONTHS[m - 1]} {y}</Typography>
            <IconButton size="small" onClick={() => shift(1)} aria-label="Next month"><NextIcon /></IconButton>
            <Tooltip title="This month"><IconButton size="small" onClick={() => { setMonth(today.slice(0, 7)); setSelected(today) }}><TodayIcon fontSize="small" /></IconButton></Tooltip>
          </Stack>
        </CardContent>
      </Card>
      {cal.error && <ErrorBox error={cal.error} />}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, mb: 3 }}>
        {WEEKDAYS.map((w) => <Typography key={w} variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>{w}</Typography>)}
        {cells.map((c, i) => {
          if (!c) return <Box key={`x${i}`} />
          const items = byDate.get(c)?.items ?? []
          const counts = Object.entries(items.reduce<Record<string, number>>((a, it) => ({ ...a, [it.kind]: (a[it.kind] ?? 0) + 1 }), {}))
          return (
            <Card key={c} variant="outlined" onClick={() => setSelected(c)}
              sx={{
                cursor: 'pointer', minHeight: 84, p: 0.75,
                borderColor: c === selected ? 'primary.main' : undefined, borderWidth: c === selected ? 2 : 1,
                bgcolor: c === today ? 'action.selected' : undefined,
              }}>
              <Typography variant="body2" sx={{ fontWeight: c === today ? 700 : 400 }}>{Number(c.slice(8))}</Typography>
              <Stack spacing={0.25} sx={{ mt: 0.5 }}>
                {counts.map(([k, n]) => (
                  <Typography key={k} variant="caption" noWrap sx={{ lineHeight: 1.2 }} color={k === 'event' ? 'primary' : 'text.secondary'}>
                    {n} {(KINDS[k]?.label ?? k).split(' ')[0].toLowerCase()}{n > 1 && !k.endsWith('s') ? 's' : ''}
                  </Typography>
                ))}
              </Stack>
            </Card>
          )
        })}
      </Box>
      {cal.isLoading && <Loading />}
      {sel && <DayCard day={sel} today={today} />}
    </>
  )
}

/** Parish calendar: generated from birthdays, anniversaries and dated records (nothing is stored per day). */
export default function Calendar() {
  const [view, setView] = useState<'today' | 'month'>('today')
  const today = todayIso()
  const toggle = <ViewToggle view={view} setView={setView} />
  return (
    <>
      <PageHeader title="Parish Today"
        subtitle={view === 'today' ? 'Birthdays and anniversaries — choose the dates and kinds, and print the list' : 'The month at a glance'} />
      {view === 'today' ? <ParishToday today={today} viewToggle={toggle} /> : <MonthView today={today} viewToggle={toggle} />}
      <ScrollButtons />
    </>
  )
}

/**
 * Parish Today can be a long list: round buttons at the bottom right jump to the top or the bottom of the page, and the
 * page's scrollbar on the right is shown clearly (always there, in the theme's accent) while this page is open.
 */
function ScrollButtons() {
  const [pos, setPos] = useState({ top: true, bottom: false })
  useEffect(() => {
    document.documentElement.classList.add('page-scrollbar')
    const update = () => {
      const el = document.documentElement
      setPos({ top: el.scrollTop < 80, bottom: el.scrollTop + window.innerHeight >= el.scrollHeight - 80 })
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const t = window.setInterval(update, 1000)   // the list grows after loading
    return () => {
      document.documentElement.classList.remove('page-scrollbar')
      window.removeEventListener('scroll', update); window.removeEventListener('resize', update); window.clearInterval(t)
    }
  }, [])
  const btn = {
    width: 44, height: 44, borderRadius: '50%', bgcolor: 'rgb(var(--accent-rgb))', color: '#fff',
    boxShadow: '0 8px 20px -8px rgba(var(--accent-rgb),0.8)', '&:hover': { bgcolor: 'rgb(var(--accent-rgb))', filter: 'brightness(1.08)' },
    '&.Mui-disabled': { bgcolor: 'rgba(var(--accent-rgb),0.25)', color: '#fff' },
  }
  return (
    <Stack className="no-print" spacing={1} sx={{ position: 'fixed', right: 28, bottom: 28, zIndex: 20 }}>
      <Tooltip title="Go to the top" placement="left">
        <span><IconButton aria-label="Go to the top" sx={btn} disabled={pos.top} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUpToLine size={20} /></IconButton></span>
      </Tooltip>
      <Tooltip title="Go to the bottom" placement="left">
        <span><IconButton aria-label="Go to the bottom" sx={btn} disabled={pos.bottom} onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })}><ArrowDownToLine size={20} /></IconButton></span>
      </Tooltip>
    </Stack>
  )
}
