import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, ButtonBase, Card, Chip, Collapse, Stack, Typography } from '@mui/material'
import { CalendarX2, CheckCircle2, ChevronDown, ChevronUp, Printer, Wrench } from 'lucide-react'
import { api } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { fmtDateTime } from '../format'

interface Item { title: string; detail: string | null; link: string }
interface Group { key: string; title: string; why: string; area: string; priority: number; count: number; items: Item[]; more: number }

const AREA_COLOR: Record<string, string> = {
  'Repeated names': '#c0392b', 'Dates to check': '#c0392b', 'Member details': '#b7791f', 'Families': '#1c7ed6',
  'Dates to add': '#7c5cf2', 'Parish': '#0f9f6e',
}
const SHOW = 25

/**
 * Needs attention: what in this parish's records the vicar can put right (worked out afresh from the live data each time).
 * Each kind of problem is a card with its count; open it to see the members or families, each with a Fix button that opens
 * the place to fix it (and comes back here after saving).
 */
export default function AttentionPage() {
  const q = useQuery({ queryKey: ['attention'], queryFn: () => api.get<{ total: number; groups: Group[]; asOf: string }>('/attention'), staleTime: 0 })
  const [open, setOpen] = useState<string | null>(null)
  const [shown, setShown] = useState<Record<string, number>>({})
  const [text, setText] = useState('')
  if (q.isLoading) return <Loading />
  if (q.error || !q.data) return <ErrorBox error={q.error} />
  const { total, groups } = q.data
  const filter = (items: Item[]) => {
    const t = text.trim().toLowerCase()
    return t ? items.filter((i) => `${i.title} ${i.detail ?? ''}`.toLowerCase().includes(t)) : items
  }

  return (
    <>
      <PageHeader title="Needs attention"
        actions={<Button variant="contained" startIcon={<CalendarX2 size={17} />} component={RouterLink} to="/attention/dates">Missing dates</Button>}
        subtitle={`Things in the records that can be put right — ${total.toLocaleString()} in all. The list is worked out afresh each time, so whatever you fix disappears from it. Checked ${fmtDateTime(q.data.asOf)}.`} />
      {groups.length === 0 ? (
        <Alert icon={<CheckCircle2 />} severity="success">Nothing needs attention — the records are in good order.</Alert>
      ) : (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
            <SearchBox value={text} onChange={setText} placeholder="Find a name or family in the list…" />
          </Stack>
          <Stack spacing={1.5}>
            {groups.map((g) => {
              const isOpen = open === g.key || !!text.trim()
              const items = filter(g.items)
              if (text.trim() && items.length === 0) return null
              const limit = shown[g.key] ?? SHOW
              const color = AREA_COLOR[g.area] ?? '#666'
              return (
                <Card key={g.key} sx={{ overflow: 'hidden', borderLeft: `4px solid ${color}` }}>
                  <ButtonBase onClick={() => setOpen(isOpen && !text.trim() ? null : g.key)} sx={{ width: '100%', display: 'flex', alignItems: 'center', gap: 2, p: 2, textAlign: 'left', justifyContent: 'flex-start' }}>
                    <Box sx={{ minWidth: 64, textAlign: 'center' }}>
                      <Typography sx={{ fontSize: 26, fontWeight: 800, lineHeight: 1, color }}>{g.count.toLocaleString()}</Typography>
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography sx={{ fontWeight: 700 }}>{g.title}</Typography>
                        <Chip size="small" label={g.area} sx={{ height: 20, fontSize: 11, color, borderColor: color }} variant="outlined" />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">{g.why}</Typography>
                    </Box>
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </ButtonBase>
                  {/* print this kind as a work list (all of them, not only the ones listed here) */}
                  <Box sx={{ px: 2, pb: isOpen ? 0.5 : 1.5, mt: -1, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button size="small" variant="outlined" startIcon={<Printer size={14} />} component={RouterLink} to={`/attention/print?group=${encodeURIComponent(g.key)}`}>
                      Print {g.count.toLocaleString()}
                    </Button>
                  </Box>
                  <Collapse in={isOpen} unmountOnExit>
                    <Box sx={{ px: 2, pb: 1.5 }}>
                      {items.slice(0, limit).map((i, n) => (
                        <Box key={`${i.link}-${n}`} sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 0.9, borderTop: 1, borderColor: 'divider' }}>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 650 }} noWrap>{i.title}</Typography>
                            {i.detail && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{i.detail}</Typography>}
                          </Box>
                          <Button size="small" variant="contained" startIcon={<Wrench size={14} />} component={RouterLink} to={i.link}>Fix</Button>
                        </Box>
                      ))}
                      {items.length > limit && (
                        <Button size="small" onClick={() => setShown((s) => ({ ...s, [g.key]: limit + 100 }))} sx={{ mt: 1 }}>
                          Show more ({(items.length - limit).toLocaleString()} more)
                        </Button>
                      )}
                      {g.more > 0 && items.length <= limit && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                          {g.more.toLocaleString()} more are not listed here; they will appear as these are fixed.
                        </Typography>
                      )}
                    </Box>
                  </Collapse>
                </Card>
              )
            })}
          </Stack>
        </>
      )}
    </>
  )
}
