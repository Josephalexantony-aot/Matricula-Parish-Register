import { useState } from 'react'
import { Button } from '@mui/material'
import { Home, Printer } from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'
import { useModule } from '../meta'
import { NewRecordDialog } from '../components/RecordDialog'
import ModuleList from './ModuleList'

/** Wards list. A ward has only two fields, so "New ward" opens a small modal instead of a full page. */
export default function WardsPage() {
  const m = useModule('wards')
  const [adding, setAdding] = useState(false)
  return (
    <>
      <ModuleList moduleKey="wards" onNew={() => setAdding(true)}
        rowAction={(r) => (
          <Button size="small" variant="outlined" startIcon={<Home size={15} />} component={RouterLink} to={`/families?ward=${r.id}`}>Families</Button>
        )}
        extraActions={
        <Button variant="outlined" startIcon={<Printer size={18} />} component={RouterLink} to="/reports/family-list?from=wards">Print family list by ward</Button>
      } />
      {m.module && <NewRecordDialog m={m.module} open={adding} onClose={() => setAdding(false)} />}
    </>
  )
}
