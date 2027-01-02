import { Button, Link } from '@mui/material'
import { Printer } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink } from 'react-router-dom'
import { api } from '../api'
import ModuleList, { type ExtraColumn } from './ModuleList'

const HIDE = ['parishionerId']   // the member link repeated the name

type FamilyOf = Record<string, { familyId: string | null; familyName: string; headPerson: string | null }>

/** Religious members (priests, sisters, brothers): the usual list with the family (and its head) in place of the member link,
 *  plus a printable list. */
export default function ReligiousMembersPage() {
  const fam = useQuery({ queryKey: ['religious-families'], queryFn: () => api.get<FamilyOf>('/reports/religious-families') })
  const columns: ExtraColumn[] = [{
    key: 'family', label: 'Family Name (Head of family)', after: 'name',
    render: (r) => {
      const f = fam.data?.[String(r.id)]
      if (!f) return ''
      const label = `${f.familyName}${f.headPerson ? ` (${f.headPerson})` : ''}`
      // opens the family (the click does not open the religious member's row)
      return f.familyId
        ? <Link component={RouterLink} to={`/families/${f.familyId}?returnTo=${encodeURIComponent('/m/religiousMembers')}`}
            onClick={(e) => e.stopPropagation()} underline="hover" sx={{ fontWeight: 600 }}>{label}</Link>
        : label
    },
  }]
  return (
    <ModuleList moduleKey="religiousMembers" hideColumns={HIDE} extraColumns={columns}
      extraActions={<Button variant="outlined" startIcon={<Printer size={18} />} component={RouterLink} to="/reports/religious-list">Print list</Button>} />
  )
}
