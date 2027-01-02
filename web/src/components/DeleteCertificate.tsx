import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip, Typography } from '@mui/material'
import { Trash2 } from 'lucide-react'
import { api } from '../api'

// Deleting a certificate used to unlock the administrator pages for a while (Jan 2027: no longer needed). A "keep unlocked"
// timer left from before is ended on start, so the administrator pages lock as they would have.
const KEEP_KEY = 'cdms.adminKeepUntil'
export function resumeAdminKeep() {
  if (!sessionStorage.getItem(KEEP_KEY)) return
  sessionStorage.removeItem(KEEP_KEY)
  void api.post('/admin/lock', {}).catch(() => undefined)
}

/**
 * Deletes an issued certificate: anyone can, after confirming. Nothing is lost: its update history is kept and the
 * Activity log records the deletion with all its details. Its number is not given again.
 */
export function DeleteCertificateButton({ id, label }: { id: string; label: string }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const run = useMutation({
    mutationFn: () => api.del(`/certificates/${id}`),
    onSuccess: () => {
      for (const k of ['parishioner', 'certificates', 'm', 'stats', 'activity']) qc.invalidateQueries({ queryKey: [k] })
      setOpen(false)
    },
  })
  return (
    <>
      <Tooltip title="Delete this certificate">
        <IconButton size="small" color="error" onClick={(e) => { e.stopPropagation(); e.preventDefault(); run.reset(); setOpen(true) }} aria-label="Delete certificate">
          <Trash2 size={15} />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => !run.isPending && setOpen(false)} maxWidth="xs" fullWidth onClick={(e) => e.stopPropagation()}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Trash2 size={20} /> Delete certificate</DialogTitle>
        <DialogContent sx={{ pt: '4px !important' }}>
          <Typography variant="body2">
            Delete <b>{label}</b>? It is removed from the certificate lists; its update history is kept and the deletion is recorded in the
            Activity log. The number is not given again.
          </Typography>
          {run.error && <Alert severity="error" sx={{ mt: 2 }}>{run.error.message}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={run.isPending}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => run.mutate()} disabled={run.isPending}>{run.isPending ? 'Deleting…' : 'Delete'}</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
