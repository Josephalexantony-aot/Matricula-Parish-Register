import { useState } from 'react'
import { Box, Button } from '@mui/material'
import { Home, List, Printer } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import type { WardsSummary } from './WardListPrint'
import { Link as RouterLink } from 'react-router-dom'
import { useModule } from '../meta'
import { NewRecordDialog } from '../components/RecordDialog'
import ModuleList from './ModuleList'

/** Wards list. A ward has only two fields, so "New ward" opens a small modal instead of a full page. */
export default function WardsPage() {
  const m = useModule('wards')
  const [adding, setAdding] = useState(false)
  // each ward's number of families (and members), for the Families buttons
  const summary = useQuery({ queryKey: ['wards-summary'], queryFn: () => api.get<WardsSummary>('/wards/summary') })
  const count = (id: string) => summary.data?.wards.find((w) => w.id === id)
  return (
    <>
      <ModuleList moduleKey="wards" onNew={() => setAdding(true)}
        rowAction={(r) => (
          <Button size="small" variant="outlined" startIcon={<Home size={15} />} component={RouterLink} to={`/families?ward=${r.id}`}
            title={count(r.id) ? `${count(r.id)!.families} families · ${count(r.id)!.members} members` : undefined}>
            Families
            {/* the number of families, as a small count badge in the theme's accent */}
            <Box component="span" sx={{
              ml: 1, minWidth: 22, height: 20, px: 0.75, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 700, lineHeight: 1, color: '#fff', bgcolor: 'rgb(var(--accent-rgb))',
            }}>{count(r.id)?.families ?? '…'}</Box>
          </Button>
        )}
        extraActions={
        <>
          <Button variant="outlined" startIcon={<List size={18} />} component={RouterLink} to="/reports/ward-list">Print ward list</Button>
          <Button variant="outlined" startIcon={<Printer size={18} />} component={RouterLink} to="/reports/family-list?from=wards">Print family list by ward</Button>
        </>
      } />
      {m.module && <NewRecordDialog m={m.module} open={adding} onClose={() => setAdding(false)} />}
    </>
  )
}
