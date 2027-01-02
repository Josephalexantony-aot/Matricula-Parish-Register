import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { api } from '../api'
import { fmtDate, fmtDateTime } from '../format'
import { Loading } from './common'

interface Line {
  revision: number; action: string; at: string; issueDate: string | null; signedBy: string | null; issuedBy: string | null
  name: string; houseName: string | null; known: boolean; changes: { field: string; from: string | null; to: string | null }[]
}

/**
 * A certificate's update history: when it was issued and each time it was issued again (which updates the same certificate),
 * with the date of issue, who signed, and what changed in the printed details since the line before. Newest first.
 */
export function CertificateHistory({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['certificate-history', id], queryFn: () => api.get<{ revision: number; lines: Line[] }>(`/certificates/${id}/history`) })
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        Update history
        <Typography variant="body2" color="text.secondary">{title}</Typography>
      </DialogTitle>
      <DialogContent dividers>
        {q.isLoading ? <Loading />
          : q.error ? <Alert severity="error">{q.error.message}</Alert>
            : q.data!.lines.length === 0
              ? <Typography variant="body2" color="text.secondary">No history was kept for this certificate yet (it was issued before history was kept). The next time it is issued, the update is recorded here.</Typography>
              : (
                <Stack spacing={1.5}>
                  {q.data!.lines.map((l) => (
                    <Box key={l.revision} sx={{ p: 1.5, borderRadius: '12px', border: 1, borderColor: 'divider', bgcolor: l.revision === q.data!.revision ? 'rgba(var(--accent-rgb),0.06)' : undefined }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
                        <Chip size="small" label={`Revision ${l.revision}`} color={l.revision === q.data!.revision ? 'primary' : 'default'} />
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{l.action}</Typography>
                        <Typography variant="caption" color="text.secondary">{fmtDateTime(l.at)}</Typography>
                      </Stack>
                      {l.action === 'Deleted'
                        ? <Typography variant="body2" color="error" sx={{ mt: 0.75 }}>{l.name}</Typography>
                        : <Typography variant="body2" sx={{ mt: 0.75 }}>
                        Date of issue {fmtDate(l.issueDate)} · signed by {l.signedBy || '—'}{l.issuedBy ? ` (${l.issuedBy})` : ''} · for {l.name}{l.houseName ? `, ${l.houseName}` : ''}
                      </Typography>}
                      {l.changes.length > 0 && (
                        <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5 }}>
                          {l.changes.map((c, i) => (
                            <Typography key={i} component="li" variant="body2">
                              <b>{c.field}:</b> {c.from ?? '(empty)'} → {c.to ?? '(empty)'}
                            </Typography>
                          ))}
                        </Box>
                      )}
                      {l.action === 'Updated' && l.changes.length === 0 && (
                        <Typography variant="caption" color="text.secondary">
                          {l.known ? 'No printed details changed (issued again, e.g. with a new date or signature).' : ''}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  )
}
