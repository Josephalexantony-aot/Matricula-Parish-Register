import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Card, Checkbox, Collapse, FormControlLabel, Typography } from '@mui/material'
import { PartyPopper, Printer } from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { IconBadge } from '../components/ui'
import ModuleList from './ModuleList'

interface Suggestion { id: string; wardNo: number; name: string; feastDay: string; saint: string }

/** Wards list, plus (for administrators) suggested feast days for wards that have none yet. */
export default function WardsPage() {
  const { isAdmin } = useAuth()
  return (
    <>
      {isAdmin && <FeastSuggestions />}
      <ModuleList moduleKey="wards" extraActions={
        <Button variant="outlined" startIcon={<Printer size={18} />} component={RouterLink} to="/reports/family-list">Print family list by ward</Button>
      } />
    </>
  )
}

function FeastSuggestions() {
  const qc = useQueryClient()
  const list = useQuery({ queryKey: ['wards', 'feast-suggestions'], queryFn: () => api.get<Suggestion[]>('/wards/feast-suggestions') })
  const [open, setOpen] = useState(false)
  const [unticked, setUnticked] = useState<Set<string>>(new Set())
  const apply = useMutation({
    mutationFn: (ids: string[]) => api.post<{ applied: number }>('/wards/feast-suggestions/apply', { wardIds: ids }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['wards'] })
      qc.invalidateQueries({ queryKey: ['m', 'wards'] })
      qc.invalidateQueries({ queryKey: ['calendar'] })
      window.dispatchEvent(new CustomEvent('app-notify', { detail: [`Feast day set for ${r.applied} ward${r.applied === 1 ? '' : 's'} — shown on the calendar from now on`] }))
      setOpen(false)
    },
  })
  const items = list.data ?? []
  if (items.length === 0) return null
  const chosen = items.filter((s) => !unticked.has(s.id)).map((s) => s.id)

  return (
    <Card sx={{ p: 2.5, mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <IconBadge icon={PartyPopper} accent="gold" size={40} />
        <Box sx={{ flex: 1, minWidth: 240 }}>
          <Typography sx={{ fontWeight: 700 }}>{items.length} wards have no feast day yet</Typography>
          <Typography variant="body2" color="text.secondary">
            They are named after saints with well-known feast days. Check the suggested dates and apply them, so ward feasts appear on the parish calendar.
          </Typography>
        </Box>
        <Button variant={open ? 'text' : 'contained'} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Review suggestions'}</Button>
      </Box>
      <Collapse in={open}>
        <Box sx={{ mt: 2, display: 'grid', gap: 0.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
          {items.map((s) => (
            <FormControlLabel key={s.id} sx={{ m: 0 }}
              control={<Checkbox checked={!unticked.has(s.id)} onChange={(e) => setUnticked((u) => { const n = new Set(u); if (e.target.checked) n.delete(s.id); else n.add(s.id); return n })} />}
              label={<Typography variant="body2"><b>Ward {s.wardNo} · {s.name}</b> — {s.feastDay} <Typography component="span" variant="caption" color="text.secondary">({s.saint})</Typography></Typography>} />
          ))}
        </Box>
        <Alert severity="info" sx={{ mt: 2 }}>
          Untick any ward that celebrates on a different (local) date and enter its date on the ward itself.
          Wards with a moveable feast (e.g. Pentecost, Holy Family) or a name shared by several saints are not suggested.
        </Alert>
        {apply.error && <Alert severity="error" sx={{ mt: 2 }}>{apply.error.message}</Alert>}
        <Box sx={{ mt: 2, textAlign: 'right' }}>
          <Button variant="contained" disabled={chosen.length === 0 || apply.isPending} onClick={() => apply.mutate(chosen)}>
            Apply {chosen.length} feast day{chosen.length === 1 ? '' : 's'}
          </Button>
        </Box>
      </Collapse>
    </Card>
  )
}
