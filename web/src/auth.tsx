import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material'
import { KeyRound, Lock, ShieldCheck } from 'lucide-react'
import { ApiError, api } from './api'
import { SERIF } from './theme'
import { Loading } from './components/common'
import { CdmsLogo } from './components/Identity'

/**
 * There is no sign-in: the app opens straight to the dashboard and everyone can work with the records.
 * Only the system administrator's pages (Backups, Data clean-up) ask for the administrator password — see AdminGate.
 */
interface AccessValue {
  /** may add and edit records (always true: there is no sign-in) */
  canEdit: boolean
  /** may delete records, change parish settings, see the activity log (always true: there is no sign-in) */
  isAdmin: boolean
}

const AccessContext = createContext<AccessValue>({ canEdit: true, isAdmin: true })

export function useAuth() {
  return useContext(AccessContext)
}

export function AuthGate({ children }: { children: ReactNode }) {
  return <AccessContext.Provider value={{ canEdit: true, isAdmin: true }}>{children}</AccessContext.Provider>
}

// ============================================================================ administrator pages

interface AdminState { passwordSet: boolean; unlocked: boolean }

export function useAdminState() {
  const qc = useQueryClient()
  const state = useQuery({ queryKey: ['admin-state'], queryFn: () => api.get<AdminState>('/admin/state'), staleTime: 0 })
  // A 401 from an administrator page means the unlock has run out (30 idle minutes): ask for the password again.
  useEffect(() => {
    const expired = () => qc.invalidateQueries({ queryKey: ['admin-state'] })
    window.addEventListener('auth-expired', expired)
    return () => window.removeEventListener('auth-expired', expired)
  }, [qc])
  return state
}

/** Shows its page only after the administrator password is entered (or set, on a new installation). */
export function AdminGate({ title, children }: { title: string; children: ReactNode }) {
  const qc = useQueryClient()
  const state = useAdminState()
  const [changing, setChanging] = useState(false)
  const lock = useMutation({
    mutationFn: () => api.post('/admin/lock', {}),
    onSuccess: () => { qc.removeQueries({ queryKey: ['backups'] }); qc.removeQueries({ queryKey: ['cleanup-scan'] }); qc.invalidateQueries({ queryKey: ['admin-state'] }) },
  })

  if (state.isLoading) return <Loading />
  if (state.error || !state.data) return <Alert severity="error">Cannot reach the CDMS server. Is the CDMS service running?</Alert>
  if (!state.data.unlocked) return <UnlockCard title={title} setup={!state.data.passwordSet} />

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2, px: 1.5, py: 1, borderRadius: '14px',
        background: 'rgba(15,159,110,0.10)', border: '1px solid rgba(15,159,110,0.25)' }}>
        <ShieldCheck size={18} color="#0f9f6e" />
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>Administrator pages are open on this computer. They lock again after 30 idle minutes.</Typography>
        <Button size="small" startIcon={<KeyRound size={15} />} onClick={() => setChanging(true)}>Change password</Button>
        <Button size="small" variant="outlined" startIcon={<Lock size={15} />} onClick={() => lock.mutate()} disabled={lock.isPending}>Lock now</Button>
      </Box>
      {children}
      {changing && <ChangeAdminPasswordDialog onClose={() => setChanging(false)} />}
    </>
  )
}

function UnlockCard({ title, setup }: { title: string; setup: boolean }) {
  const qc = useQueryClient()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const mismatch = setup && confirm.length > 0 && confirm !== password
  const go = useMutation({
    mutationFn: () => api.post(setup ? '/admin/setup' : '/admin/unlock', { password }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-state'] }),
  })
  const errs = go.error instanceof ApiError ? go.error.fieldErrors : {}
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', pt: { xs: 2, md: 6 } }}>
      <Card sx={{ width: '100%', maxWidth: 440, borderRadius: '26px' }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
            <CdmsLogo size={64} />
            <Box>
              <Typography sx={{ fontFamily: SERIF, fontWeight: 700, fontSize: 26, lineHeight: 1.1 }}>{title}</Typography>
              <Typography variant="body2" color="text.secondary">For the system administrator only</Typography>
            </Box>
          </Box>
          <Typography color="text.secondary" sx={{ mb: 2.5 }}>
            {setup
              ? 'No administrator password has been set yet. Choose one now (at least 8 characters). Keep it safe: it opens Backups and Data clean-up.'
              : 'Enter the administrator password to open this page.'}
          </Typography>
          <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); if (!mismatch) go.mutate() }}>
            {go.error && !Object.keys(errs).length && <Alert severity="error">{go.error.message}</Alert>}
            <TextField label={setup ? 'New administrator password' : 'Administrator password'} type="password" value={password} autoFocus
              onChange={(e) => setPassword(e.target.value)} error={!!errs.password} helperText={errs.password?.[0] ?? (setup ? 'At least 8 characters' : ' ')}
              autoComplete={setup ? 'new-password' : 'current-password'} />
            {setup && <TextField label="Repeat the password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              error={mismatch} helperText={mismatch ? 'The passwords do not match' : ' '} autoComplete="new-password" />}
            <Button type="submit" variant="contained" size="large" startIcon={<Lock size={17} />} disabled={go.isPending || !password || mismatch || (setup && !confirm)}>
              {setup ? 'Set password and open' : 'Open'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}

function ChangeAdminPasswordDialog({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [done, setDone] = useState(false)
  const save = useMutation({ mutationFn: () => api.post('/admin/change-password', form), onSuccess: () => setDone(true) })
  const errs = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const mismatch = form.confirm.length > 0 && form.confirm !== form.newPassword
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Change the administrator password</DialogTitle>
      <DialogContent>
        {done ? <Alert severity="success">Password changed.</Alert> : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            {save.error && !Object.keys(errs).length && <Alert severity="error">{save.error.message}</Alert>}
            <TextField label="Current password" type="password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} error={!!errs.currentPassword} helperText={errs.currentPassword?.[0]} />
            <TextField label="New password" type="password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} error={!!errs.password} helperText={errs.password?.[0] ?? 'At least 8 characters'} />
            <TextField label="Repeat the new password" type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={mismatch} helperText={mismatch ? 'The passwords do not match' : ' '} />
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{done ? 'Close' : 'Cancel'}</Button>
        {!done && <Button variant="contained" onClick={() => save.mutate()} disabled={save.isPending || mismatch || !form.newPassword || !form.confirm}>Change</Button>}
      </DialogActions>
    </Dialog>
  )
}
