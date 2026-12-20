import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Box, Card, CardContent, Chip, Divider, IconButton, Link, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material'
import PrevIcon from '@mui/icons-material/ChevronLeft'
import NextIcon from '@mui/icons-material/ChevronRight'
import TodayIcon from '@mui/icons-material/TodayOutlined'
import PrintIcon from '@mui/icons-material/PrintOutlined'
import { api, qs } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { todayIso } from '../format'

export interface CalendarItem {
  kind: 'birthday' | 'wedding' | 'death' | 'ordination' | 'profession' | 'event' | string
  title: string
  subtitle: string | null
  years: number | null
  module: string
  id: string
  link: string
}
export interface CalendarDay { date: string; items: CalendarItem[] }
interface CalendarResponse { from: string; to: string; days: CalendarDay[] }

const KINDS: Record<string, { label: string; color: 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'default' }> = {
  event: { label: 'Event', color: 'primary' },
  feast: { label: 'Ward feast', color: 'warning' },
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
const dayLabel = (s: string) => parse(s).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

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

/** "Parish Today": today and the next 7 days, a prayer / mass-intention list. */
function ParishToday({ today }: { today: string }) {
  const cal = useCalendar(today, addDays(today, 7))
  if (cal.isLoading) return <Loading />
  if (cal.error || !cal.data) return <ErrorBox error={cal.error} />
  return <>{cal.data.days.map((d) => <DayCard key={d.date} day={d} today={today} />)}</>
}

function MonthView({ today }: { today: string }) {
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
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
        <IconButton onClick={() => shift(-1)} aria-label="Previous month"><PrevIcon /></IconButton>
        <Typography variant="h6" sx={{ minWidth: 200, textAlign: 'center' }}>{MONTHS[m - 1]} {y}</Typography>
        <IconButton onClick={() => shift(1)} aria-label="Next month"><NextIcon /></IconButton>
        <Tooltip title="This month"><IconButton onClick={() => { setMonth(today.slice(0, 7)); setSelected(today) }}><TodayIcon /></IconButton></Tooltip>
      </Stack>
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
  return (
    <>
      <PageHeader
        title="Parish calendar"
        subtitle={view === 'today' ? 'Parish today: ward feasts, birthdays, anniversaries and events for the coming week' : 'Month view'}
        actions={
          <>
            <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)}>
              <ToggleButton value="today">Parish today</ToggleButton>
              <ToggleButton value="month">Month</ToggleButton>
            </ToggleButtonGroup>
            <Tooltip title="Print"><IconButton onClick={() => window.print()}><PrintIcon /></IconButton></Tooltip>
          </>
        }
      />
      {view === 'today' ? <ParishToday today={today} /> : <MonthView today={today} />}
    </>
  )
}
