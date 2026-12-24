import { Box, Tooltip } from '@mui/material'
import ModuleList, { type ExtraColumn } from './ModuleList'

/** Green dot for a living member, grey for one who has died. */
function LifeDot({ deceased }: { deceased: boolean }) {
  return (
    <Tooltip title={deceased ? 'Deceased' : 'Living'}>
      <Box component="span" aria-label={deceased ? 'Deceased' : 'Living'} sx={{
        display: 'inline-block', width: 8, height: 8, borderRadius: '50%', verticalAlign: 'middle',
        bgcolor: deceased ? '#9aa0a6' : '#22b35e',
        boxShadow: deceased ? 'none' : '0 0 0 2px rgba(34,179,94,0.18)',
      }} />
    </Tooltip>
  )
}

const COLUMNS: ExtraColumn[] = [
  { key: 'living', label: 'Living', after: 'familyPosition', align: 'center', sortKey: 'living', render: (r) => <LifeDot deceased={r.status === 'Deceased'} /> },
]

/** Members list: the name first (in bold), the family as plain text (no head in brackets), then relation to head and a living/deceased dot. */
export default function MembersPage() {
  return <ModuleList moduleKey="parishioners" firstColumns={['name', 'familyId']} plainReferences extraColumns={COLUMNS} />
}
