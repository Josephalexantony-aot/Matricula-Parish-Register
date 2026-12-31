import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, ButtonBase, Card, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { CalendarX2, Pencil, Printer, Save } from 'lucide-react'
import { ApiError, api, qs } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { DateInput } from '../components/DateInput'
import { Pager, usePageSize } from '../components/Pager'
import { fmtDate } from '../format'
import { useDebounced } from '../hooks'

interface Tile { key: string; title: string; why: string; count: number }
interface Row {
  id: string; name: string; familyId: string | null; familyName: string | null; wardNo: number | null; status: string; age: number | null
  dateOfBirth: string | null; baptismDate: string | null; holyCommunionDate: string | null; confirmationDate: string | null; marriageDate: string | null
  reason: string; field: string | null; deathRecordId: string | null
}

/**
 * Needs attention → Missing dates: a tile for each date a person has (birth, baptism, Holy Communion, confirmation,
 * marriage, death, ordination) with how many members it is missing for — judged from what is already known. Click a tile
 * to list those members: search, the dates already known, and fill the missing date right there (or open Edit).
 */
export default function MissingDatesPage() {
  const [sp, setSp] = useSearchParams()
  const tiles = useQuery({ queryKey: ['attention', 'dates'], queryFn: () => api.get<{ tiles: Tile[]; members: number }>('/attention/dates'), staleTime: 0 })
  const kind = sp.get('kind') ?? tiles.data?.tiles.find((t) => t.count > 0)?.key ?? 'dob'
  const [text, setText] = useState(sp.get('q') ?? '')
  const q = useDebounced(text)
  const [page, setPage] = useState(1)
  const [size, setSize] = usePageSize('missing-dates')
  useEffect(() => { setPage(1) }, [kind, q])
  const list = useQuery({
    queryKey: ['attention', 'dates', kind, q, page, size],
    queryFn: () => api.get<{ kind: Tile & { field: string | null }; total: number; items: Row[] }>(`/attention/dates/${kind}${qs({ q, page, pageSize: size })}`),
    placeholderData: keepPreviousData, staleTime: 0,
  })
  if (tiles.isLoading) return <Loading />
  if (tiles.error || !tiles.data) return <ErrorBox error={tiles.error} />
  const choose = (k: string) => { const p = new URLSearchParams(sp); p.set('kind', k); setSp(p, { replace: true }) }

  return (
    <>
      <PageHeader title="Missing dates"
        subtitle={`Every date that belongs to a person, and who it is missing for — judged from what is already known (e.g. a confirmation recorded means the baptism took place). ${tiles.data.members.toLocaleString()} current and deceased members checked.`} />

      {/* a tile for each date */}
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, mb: 3 }}>
        {tiles.data.tiles.map((t) => {
          const on = t.key === kind
          return (
            <ButtonBase key={t.key} onClick={() => choose(t.key)} sx={(th) => ({
              display: 'block', textAlign: 'left', p: 1.75, borderRadius: '16px', transition: 'all .15s ease',
              bgcolor: on ? 'rgba(var(--accent-rgb), 0.12)' : th.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
              border: '1px solid', borderColor: on ? 'rgb(var(--accent-rgb))' : 'divider',
              '&:hover': { borderColor: 'rgb(var(--accent-rgb))' },
            })}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3 }}>{t.title}</Typography>
                <CalendarX2 size={18} style={{ opacity: 0.5, flexShrink: 0 }} />
              </Stack>
              <Typography sx={{ fontSize: 28, fontWeight: 800, lineHeight: 1.2, mt: 0.5, color: t.count ? 'text.primary' : 'success.main' }}>{t.count.toLocaleString()}</Typography>
            </ButtonBase>
          )
        })}
      </Box>

      {/* the members it is missing for */}
      {list.data && (
        <>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 1.5, alignItems: { md: 'center' } }}>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>{list.data.kind.title}</Typography>
              <Typography variant="body2" color="text.secondary">{list.data.kind.why}</Typography>
            </Box>
            <Box sx={{ width: { md: 360 } }}><SearchBox value={text} onChange={setText} placeholder="Find a name or family…" /></Box>
            <Button variant="outlined" startIcon={<Printer size={16} />} component={RouterLink} disabled={list.data.total === 0}
              to={`/attention/dates/print?kind=${kind}${q ? `&q=${encodeURIComponent(q)}` : ''}`}>Print {list.data.total.toLocaleString()}</Button>
          </Stack>
          {list.data.total === 0 ? (
            <Alert severity="success">{q ? 'No one matches the search.' : 'Nothing missing here.'}</Alert>
          ) : (
            <Card>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Member</TableCell><TableCell>Family</TableCell><TableCell align="center">Age</TableCell>
                    <TableCell>Dates known</TableCell><TableCell>Why</TableCell><TableCell align="right">Fill in</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {list.data.items.map((r) => <MissingRow key={r.id} r={r} />)}
                </TableBody>
              </Table>
              <Pager count={list.data.total} page={page} size={size} onPage={setPage} onSize={setSize} />
            </Card>
          )}
        </>
      )}
    </>
  )
}

const LABELS: [keyof Row, string][] = [['dateOfBirth', 'Born'], ['baptismDate', 'Baptism'], ['holyCommunionDate', 'Communion'], ['confirmationDate', 'Confirmation'], ['marriageDate', 'Marriage']]

/** One member: the dates already known, why they are listed, and the missing date to fill in (saved at once). */
function MissingRow({ r }: { r: Row }) {
  const here = useLocation()
  const back = encodeURIComponent(here.pathname + here.search)
  const [value, setValue] = useState<string | null>(null)
  const save = useMutation({ mutationFn: () => api.put(`/m/parishioners/${r.id}`, { [r.field!]: value }) })
  const error = save.error instanceof ApiError ? Object.values(save.error.fieldErrors)[0]?.[0] ?? save.error.message : save.error?.message
  return (
    <TableRow sx={{ opacity: r.status === 'Deceased' ? 0.85 : 1 }}>
      <TableCell>
        <RouterLink to={`/parishioners/${r.id}`} style={{ color: 'inherit', fontWeight: 650, textDecoration: 'none' }}>{r.name}</RouterLink>
        {r.status === 'Deceased' && <Chip size="small" label="Deceased" sx={{ ml: 0.75, height: 18, fontSize: 10.5 }} />}
      </TableCell>
      <TableCell>{r.familyName ?? '—'}{r.wardNo != null && <Typography component="span" variant="caption" color="text.secondary"> · ward {r.wardNo}</Typography>}</TableCell>
      <TableCell align="center">{r.age ?? '—'}</TableCell>
      <TableCell>
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {LABELS.filter(([k]) => r[k]).map(([k, l]) => <Chip key={k} size="small" variant="outlined" label={`${l} ${fmtDate(r[k] as string)}`} sx={{ height: 20, fontSize: 11 }} />)}
          {LABELS.every(([k]) => !r[k]) && <Typography variant="caption" color="text.secondary">none</Typography>}
        </Stack>
      </TableCell>
      <TableCell><Typography variant="body2" color="text.secondary">{r.reason}</Typography></TableCell>
      <TableCell align="right" sx={{ minWidth: 330 }}>
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', alignItems: 'center' }}>
          {r.field ? (
            <>
              <Box sx={{ width: 160 }}><DateInput label="Date" value={value} onChange={setValue} size="small" /></Box>
              <Button size="small" variant="contained" startIcon={<Save size={14} />} disabled={!value || save.isPending} onClick={() => save.mutate()}>Save</Button>
            </>
          ) : r.deathRecordId ? (
            <Button size="small" variant="contained" component={RouterLink} to={`/m/deaths/${r.deathRecordId}/edit?returnTo=${back}`}>Open death entry</Button>
          ) : r.reason === 'marked deceased' ? (
            <Button size="small" variant="contained" component={RouterLink} to={`/m/deaths/new?fromParishioner=${r.id}&returnTo=${back}`}>Add death entry</Button>
          ) : null}
          <Button size="small" variant="outlined" startIcon={<Pencil size={14} />} component={RouterLink} to={`/m/parishioners/${r.id}/edit?returnTo=${back}`}>Edit</Button>
        </Stack>
        {error && <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>{error}</Typography>}
      </TableCell>
    </TableRow>
  )
}
