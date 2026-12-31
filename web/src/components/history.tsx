import { useQuery } from '@tanstack/react-query'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { api, qs, type Paged } from '../api'
import { Loading, ErrorBox } from './common'
import { fmtDateTime } from '../format'

export interface AuditEntry {
  id: number
  at: string
  userName: string | null
  action: string
  entity: string | null
  entityId: string | null
  summary: string | null
  changes: string | null
}

/** Readable "field: old → new" lines from an audit entry. */
export function ChangeList({ entry }: { entry: AuditEntry }) {
  if (!entry.changes) return null
  let parsed: Record<string, unknown>
  try { parsed = JSON.parse(entry.changes) } catch { return null }
  return (
    <Box component="ul" sx={{ m: 0, pl: 2 }}>
      {Object.entries(parsed).map(([k, v]) => (
        <li key={k}>
          <Typography variant="body2" component="span">
            <b>{k}</b>: {Array.isArray(v) ? <>{String(v[0] ?? '—')} → {String(v[1] ?? '—')}</> : String(v ?? '—')}
          </Typography>
        </li>
      ))}
    </Box>
  )
}

/** All changes made to one record (admin only). */
export function HistoryDialog({ entityId, title, onClose }: { entityId: string; title: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['audit', entityId], queryFn: () => api.get<Paged<AuditEntry>>(`/audit${qs({ entityId, pageSize: 200 })}`) })
  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>History: {title}</DialogTitle>
      <DialogContent>
        {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : q.data!.items.length === 0 ? (
          <Typography color="text.secondary">No changes recorded since the data was imported.</Typography>
        ) : (
          <Table size="small">
            <TableHead><TableRow><TableCell>When</TableCell><TableCell>Who</TableCell><TableCell>What</TableCell><TableCell>Changes</TableCell></TableRow></TableHead>
            <TableBody>
              {q.data!.items.map((e) => (
                <TableRow key={e.id} sx={{ verticalAlign: 'top' }}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDateTime(e.at)}</TableCell>
                  <TableCell>{e.userName ?? 'system'}</TableCell>
                  <TableCell>{e.action}</TableCell>
                  <TableCell><ChangeList entry={e} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  )
}
