import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material'
import { ShieldCheck, Trash2 } from 'lucide-react'
import { api } from '../api'

// "Delete, keep unlocked 5 minutes": the administrator pages stay unlocked for 5 minutes, then lock by themselves.
const KEEP_KEY = 'cdms.adminKeepUntil'
const KEEP_MS = 5 * 60_000
let lockTimer: number | undefined
function lockNow() {
  sessionStorage.removeItem(KEEP_KEY)
  window.clearTimeout(lockTimer)
  return api.post('/admin/lock', {}).catch(() => undefined)
}
function keepUnlocked(until: number) {
  sessionStorage.setItem(KEEP_KEY, String(until))
  window.clearTimeout(lockTimer)
  lockTimer = window.setTimeout(() => { void lockNow() }, Math.max(0, until - Date.now()))
}
/** On start (e.g. after a reload): lock when the 5 minutes are up, or at once if they already are. */
export function resumeAdminKeep() {
  const until = Number(sessionStorage.getItem(KEEP_KEY))
  if (!until) return
  if (until <= Date.now()) void lockNow(); else keepUnlocked(until)
}
const keptUntil = () => { const u = Number(sessionStorage.getItem(KEEP_KEY)); return u > Date.now() ? u : 0 }

/**
 * Deletes an issued certificate: for the system administrator only. The button opens the administrator password window
 * (unless the administrator pages are already unlocked in this browser); the certificate and its update history are then
 * deleted. Its number is not given again.
 */
export function DeleteCertificateButton({ id, label }: { id: string; label: string }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const run = useMutation({
    mutationFn: async (keep: boolean) => {
      const state = await api.get<{ passwordSet: boolean; unlocked: boolean }>('/admin/state')
      if (!state.passwordSet) throw new Error('No administrator password has been set yet. Set it under Backups first.')
      if (!state.unlocked) await api.post('/admin/unlock', { password })
      // afterwards: locked again, or kept unlocked for 5 minutes (from now, or the time already running)
      let ok = false
      try { await api.del(`/certificates/${id}`); ok = true }
      finally { if (ok && keep) keepUnlocked(keptUntil() || Date.now() + KEEP_MS); else await lockNow() }
    },
    onSuccess: () => {
      for (const k of ['parishioner', 'certificates', 'm', 'stats', 'admin-state']) qc.invalidateQueries({ queryKey: [k] })
      setOpen(false)
    },
  })
  const start = async () => {
    setPassword(''); run.reset(); setOpen(true)
    try { setUnlocked((await api.get<{ unlocked: boolean }>('/admin/state')).unlocked) } catch { setUnlocked(false) }
  }
  return (
    <>
      <Tooltip title="Delete this certificate (system administrator only)">
        <IconButton size="small" color="error" onClick={(e) => { e.stopPropagation(); e.preventDefault(); void start() }} aria-label="Delete certificate">
          <Trash2 size={15} />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => !run.isPending && setOpen(false)} maxWidth="xs" fullWidth onClick={(e) => e.stopPropagation()}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><ShieldCheck size={20} /> Delete certificate</DialogTitle>
        <form onSubmit={(e) => { e.preventDefault(); run.mutate(false) }}>
          <DialogContent sx={{ pt: '4px !important' }}>
            <Stack spacing={2}>
              <Typography variant="body2">
                Delete <b>{label}</b>? Its update history is deleted too, and the number is not given again. This cannot be undone.
              </Typography>
              {unlocked && keptUntil() > 0 && (
                <Alert severity="info" sx={{ py: 0 }}>Unlocked for about {Math.max(1, Math.round((keptUntil() - Date.now()) / 60_000))} more minute(s).</Alert>
              )}
              {!unlocked && (
                <TextField label="Administrator password" type="password" value={password} autoFocus required
                  onChange={(e) => setPassword(e.target.value)} helperText="Only the system administrator can delete an issued certificate." />
              )}
              {run.error && <Alert severity="error">{run.error.message}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)} disabled={run.isPending}>Cancel</Button>
            <Button color="error" variant="outlined" disabled={run.isPending || (!unlocked && !password)} onClick={() => run.mutate(true)}>
              {unlocked && keptUntil() > 0 ? 'Delete, keep unlocked' : 'Delete, keep unlocked 5 min'}
            </Button>
            <Button type="submit" color="error" variant="contained" disabled={run.isPending || (!unlocked && !password)}>{run.isPending ? 'Deleting…' : 'Delete and lock'}</Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  )
}
