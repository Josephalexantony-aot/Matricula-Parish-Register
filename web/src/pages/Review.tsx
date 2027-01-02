import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Card, Link, Skeleton, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { CopyCheck } from 'lucide-react'
import { api } from '../api'
import { ErrorBox, PageHeader } from '../components/common'
import { IconBadge, Pill } from '../components/ui'
import { fmtDate } from '../format'
import { DeleteRecordButton } from '../components/deleteRecord'

interface DuplicateGroup {
  module: string
  moduleTitle: string
  role: string
  person: { id: string; name: string; familyId: string | null }
  entries: { id: string; title: string | null; registrationNo: string | null; date: string | null }[]
}

/**
 * Members recorded more than once in the same register (mostly from the old system, e.g. an entry plus a "Copy").
 * Nothing is merged or deleted automatically: open the entries, keep the correct one, and delete the wrong one
 * (administrators only; deletions are kept in the history and blocked when a certificate was issued from the entry).
 */
export default function ReviewPage() {
  const dup = useQuery({ queryKey: ['review', 'duplicates'], queryFn: () => api.get<DuplicateGroup[]>('/review/duplicates'), refetchOnMount: 'always' })
  return (
    <>
      <PageHeader title="Data review" subtitle="Records that need a human decision. Nothing here is changed automatically." />
      <Alert severity="info" sx={{ mb: 3 }}>
        To resolve a duplicate, open the entries, keep the correct one (correct it if needed) and delete the others with <b>Delete</b> here. The list
        updates straight away; a member drops off it once only one entry is left.
        Entries that certificates were issued from cannot be deleted. Other import findings are in the{' '}
        <Link component={RouterLink} to="/import">import report</Link>. Entries that were saved many times over (identical copies) can be removed together in{' '}
        <Link component={RouterLink} to="/cleanup">Data clean-up</Link>.
      </Alert>
      <Card sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
          <IconBadge icon={CopyCheck} accent="coral" size={36} />
          <Box>
            <Typography variant="h6" sx={{ fontSize: 17 }}>Duplicate register entries</Typography>
            <Typography variant="caption" color="text.secondary">Members with more than one entry in the same register</Typography>
          </Box>
          {dup.data && <Box sx={{ ml: 'auto' }}><Pill accent={dup.data.length ? 'coral' : 'teal'}>{dup.data.length} to review</Pill></Box>}
        </Box>
        {dup.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} height={44} />)}
        {dup.error && <ErrorBox error={dup.error} />}
        {dup.data?.length === 0 && <Typography color="text.secondary">No duplicates found.</Typography>}
        {!!dup.data?.length && (
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Member</TableCell><TableCell>Register</TableCell><TableCell>Entries (open each to compare)</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {dup.data.map((g) => (
                <TableRow key={`${g.module}-${g.role}-${g.person.id}`} sx={{ verticalAlign: 'top' }}>
                  <TableCell><Link component={RouterLink} to={`/parishioners/${g.person.id}`}>{g.person.name}</Link></TableCell>
                  <TableCell>{g.moduleTitle}{g.role !== 'Parishioner' ? ` (${g.role})` : ''}</TableCell>
                  <TableCell>
                    {g.entries.map((e) => (
                      <Box key={e.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 30 }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Link component={RouterLink} to={`/m/${g.module}/${e.id}`}>
                            {e.registrationNo ? `Reg. ${e.registrationNo}` : 'No register number'}
                          </Link>
                          <Typography component="span" variant="body2" color="text.secondary"> · {e.date ? fmtDate(e.date) : 'no date'} · {e.title}</Typography>
                        </Box>
                        {g.entries.length > 1 && <DeleteRecordButton small moduleKey={g.module} id={e.id} title={`${g.moduleTitle}: ${e.title ?? g.person.name}${e.registrationNo ? ` (Reg. ${e.registrationNo})` : ''}`} />}
                      </Box>
                    ))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  )
}
