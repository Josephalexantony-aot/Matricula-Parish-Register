import { useRef, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, MenuItem,
  Stack, Switch, Table, TableBody, TableCell, TableHead, TablePagination, TableRow, TextField, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import BackupIcon from '@mui/icons-material/BackupOutlined'
import { ApiError, api, qs, type Paged } from '../api'
import { useAuth } from '../auth'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { ChangeList, type AuditEntry } from '../components/history'
import { useDebounced } from '../hooks'
import { ROLES, roleLabel, type RoleKey } from '../roles'

// ============================================================ Users
interface UserRow { id: string; userName: string; displayName: string; role: string; isActive: boolean; createdAt: string; lastLoginAt: string | null }


export function UsersPage() {
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.get<UserRow[]>('/users') })
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null)
  return (
    <>
      <PageHeader title="Users" subtitle="People who can sign in to this parish's records."
        actions={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>New user</Button>} />
      {users.isLoading ? <Loading /> : users.error ? <ErrorBox error={users.error} /> : (
        <Card>
          <Table size="small">
            <TableHead><TableRow><TableCell>Name</TableCell><TableCell>User name</TableCell><TableCell>Access</TableCell><TableCell>Last sign-in</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {users.data!.map((u) => (
                <TableRow key={u.id} hover className="row-link" onClick={() => setEditing(u)}>
                  <TableCell>{u.displayName}</TableCell>
                  <TableCell>{u.userName}</TableCell>
                  <TableCell>{roleLabel(u.role)}</TableCell>
                  <TableCell>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'never'}</TableCell>
                  <TableCell>{!u.isActive && <Chip size="small" label="disabled" />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <Card sx={{ p: 2.5, mt: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Access levels</Typography>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
          {(Object.keys(ROLES) as RoleKey[]).map((r) => (
            <Box key={r}>
              <Typography sx={{ fontWeight: 700 }}>{ROLES[r].label}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>{ROLES[r].who}</Typography>
              <Typography variant="body2">{ROLES[r].can}</Typography>
            </Box>
          ))}
        </Box>
      </Card>
      {editing && <UserDialog user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function UserDialog({ user, onClose }: { user: UserRow | null; onClose: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ userName: user?.userName ?? '', displayName: user?.displayName ?? '', role: user?.role ?? 'Clerk', isActive: user?.isActive ?? true, password: '' })
  const save = useMutation({
    mutationFn: () => user ? api.put(`/users/${user.id}`, form) : api.post('/users', form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); onClose() },
  })
  const errs = save.error instanceof ApiError ? save.error.fieldErrors : {}
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{user ? `Edit ${user.userName}` : 'New user'}</DialogTitle>
      <DialogContent>
        {save.error && !Object.keys(errs).length && <Alert severity="error" sx={{ mb: 2 }}>{save.error.message}</Alert>}
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Name" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          <TextField label="User name" value={form.userName} disabled={!!user} onChange={(e) => setForm({ ...form, userName: e.target.value })} error={!!errs.userName} helperText={errs.userName?.[0]} />
          <TextField select label="Access" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} error={!!errs.role}
            helperText={errs.role?.[0] ?? ROLES[form.role as RoleKey]?.can}>
            {(Object.keys(ROLES) as RoleKey[]).map((r) => (
              <MenuItem key={r} value={r}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{ROLES[r].label}</Typography>
                  <Typography variant="caption" color="text.secondary">{ROLES[r].who}</Typography>
                </Box>
              </MenuItem>
            ))}
          </TextField>
          <TextField label={user ? 'New password (leave empty to keep)' : 'Password'} type="password" value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} error={!!errs.password} helperText={errs.password?.[0] ?? 'At least 8 characters'} />
          {user && <FormControlLabel control={<Switch checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />} label="Can sign in" />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>
      </DialogActions>
    </Dialog>
  )
}

// ============================================================ Change own password
export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [done, setDone] = useState(false)
  const save = useMutation({ mutationFn: () => api.post('/auth/change-password', form), onSuccess: () => setDone(true) })
  const errs = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const mismatch = form.confirm.length > 0 && form.confirm !== form.newPassword
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Change password</DialogTitle>
      <DialogContent>
        {done ? <Alert severity="success">Password changed.</Alert> : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField label="Current password" type="password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} error={!!errs.currentPassword} helperText={errs.currentPassword?.[0]} />
            <TextField label="New password" type="password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} error={!!errs.password} helperText={errs.password?.[0] ?? 'At least 8 characters'} />
            <TextField label="Repeat new password" type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={mismatch} helperText={mismatch ? 'Passwords do not match' : ' '} />
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{done ? 'Close' : 'Cancel'}</Button>
        {!done && <Button variant="contained" onClick={() => save.mutate()} disabled={save.isPending || mismatch || !form.newPassword}>Change</Button>}
      </DialogActions>
    </Dialog>
  )
}

// ============================================================ Backups
interface BackupRow { name: string; sizeBytes: number; createdAt: string; kind: string }

export function BackupsPage() {
  const qc = useQueryClient()
  const list = useQuery({ queryKey: ['backups'], queryFn: () => api.get<{ folder: string; items: BackupRow[] }>('/backups') })
  const create = useMutation({ mutationFn: () => api.post('/backups', {}), onSuccess: () => qc.invalidateQueries({ queryKey: ['backups'] }) })
  const [restore, setRestore] = useState<{ name?: string; file?: File } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const doRestore = useMutation({
    mutationFn: async () => {
      if (restore?.file) {
        const fd = new FormData(); fd.append('file', restore.file)
        const res = await fetch('/api/backups/restore-upload', { method: 'POST', body: fd })
        if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(Object.values(d.errors ?? {}).flat()[0] as string ?? d.title ?? 'Restore failed') }
        return res.json()
      }
      return api.post(`/backups/${restore!.name}/restore`, {})
    },
    onSuccess: () => { qc.clear(); window.location.href = '/' },
  })

  return (
    <>
      <PageHeader title="Backups" subtitle="A backup is taken automatically every day (the last 30 are kept). Copy backups to a USB drive regularly."
        actions={<>
          <Button variant="outlined" onClick={() => fileInput.current?.click()}>Restore from file…</Button>
          <Button variant="contained" startIcon={<BackupIcon />} onClick={() => create.mutate()} disabled={create.isPending}>Back up now</Button>
        </>} />
      <input ref={fileInput} type="file" accept=".db" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setRestore({ file: f }); e.target.value = '' }} />
      {create.error && <Alert severity="error" sx={{ mb: 2 }}>{create.error.message}</Alert>}
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Stored in {list.data!.folder}</Typography>
          <Card>
            <Table size="small">
              <TableHead><TableRow><TableCell>Backup</TableCell><TableCell>Type</TableCell><TableCell>Taken</TableCell><TableCell align="right">Size</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {list.data!.items.map((b) => (
                  <TableRow key={b.name}>
                    <TableCell>{b.name}</TableCell>
                    <TableCell>{b.kind}</TableCell>
                    <TableCell>{new Date(b.createdAt).toLocaleString()}</TableCell>
                    <TableCell align="right">{(b.sizeBytes / 1024 / 1024).toFixed(1)} MB</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button size="small" href={`/api/backups/${b.name}`}>Download</Button>
                      <Button size="small" color="warning" onClick={() => setRestore({ name: b.name })}>Restore</Button>
                    </TableCell>
                  </TableRow>
                ))}
                {list.data!.items.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No backups yet.</Typography></TableCell></TableRow>}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
      <Dialog open={!!restore} onClose={() => setRestore(null)}>
        <DialogTitle>Restore this backup?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            All current data will be replaced with “{restore?.name ?? restore?.file?.name}”. A backup of the current data is taken first,
            so this can be undone by restoring that backup.
          </DialogContentText>
          {doRestore.error && <Alert severity="error" sx={{ mt: 2 }}>{doRestore.error.message}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRestore(null)}>Cancel</Button>
          <Button color="warning" variant="contained" onClick={() => doRestore.mutate()} disabled={doRestore.isPending}>Restore</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

// ============================================================ Audit log
export function AuditLogPage() {
  const { isAdmin } = useAuth()
  const [text, setText] = useState('')
  const q = useDebounced(text)
  const [page, setPage] = useState(1)
  const log = useQuery({
    queryKey: ['audit', 'all', q, page],
    queryFn: () => api.get<Paged<AuditEntry>>(`/audit${qs({ q, page, pageSize: 50 })}`),
    placeholderData: keepPreviousData,
    enabled: isAdmin,
  })
  return (
    <>
      <PageHeader title="Activity log" subtitle="Every sign-in and every change to the records, with who made it." />
      <Stack sx={{ mb: 2 }}><SearchBox value={text} onChange={(v) => { setText(v); setPage(1) }} placeholder="Search by name, user or record type…" /></Stack>
      {log.isLoading ? <Loading /> : log.error ? <ErrorBox error={log.error} /> : (
        <Card>
          <Table size="small">
            <TableHead><TableRow><TableCell>When</TableCell><TableCell>User</TableCell><TableCell>Action</TableCell><TableCell>Record</TableCell><TableCell>Details</TableCell></TableRow></TableHead>
            <TableBody>
              {log.data!.items.map((e) => (
                <TableRow key={e.id} sx={{ verticalAlign: 'top' }}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{new Date(e.at).toLocaleString()}</TableCell>
                  <TableCell>{e.userName ?? 'system'}</TableCell>
                  <TableCell>{e.action}</TableCell>
                  <TableCell>{e.entity ? `${e.entity}: ` : ''}{e.summary}</TableCell>
                  <TableCell>{e.action === 'Update' && <ChangeList entry={e} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination component="div" count={log.data!.total} page={page - 1} rowsPerPage={50} rowsPerPageOptions={[]} onPageChange={(_, p) => setPage(p + 1)} />
        </Card>
      )}
    </>
  )
}
