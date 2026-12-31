import { Button } from '@mui/material'
import { Printer } from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'
import ModuleList from './ModuleList'

/** Religious members (priests, sisters, brothers): the usual list, plus a printable list. */
export default function ReligiousMembersPage() {
  return (
    <ModuleList moduleKey="religiousMembers"
      extraActions={<Button variant="outlined" startIcon={<Printer size={18} />} component={RouterLink} to="/reports/religious-list">Print list</Button>} />
  )
}
