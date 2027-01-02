import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, List, ListItem, ListItemIcon,
  ListItemText, TextField, Typography,
} from '@mui/material'
import { AlertTriangle, Trash2 } from 'lucide-react'
import { api, qs } from '../api'
import { useAuth } from '../auth'

interface Check {
  name: string
  family: string | null
  warnings: string[]
  ownEntries: { module: string; register: string; id: string; title: string; hasCertificate: boolean }[]
}

/**
 * Deleting a member (e.g. one entered twice): shows what will happen (the warnings), then asks for DELETE to be typed.
 * The server removes the member's links, and (unless unticked) their own register entries that no certificate was issued from.
 */
export function DeleteMemberButton({ id, name, afterDelete }: { id: string; name: string; afterDelete: string }) {
  const { isAdmin } = useAuth()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [withEntries, setWithEntries] = useState(true)
  const check = useQuery({ queryKey: ['member-delete-check', id], queryFn: () => api.get<Check>(`/members/${id}/delete-check`), enabled: open, gcTime: 0 })
  const del = useMutation({
    mutationFn: () => api.del<{ deletedEntries: number }>(`/members/${id}${qs({ confirm: 'DELETE', deleteEntries: withEntries })}`),
    onSuccess: (r) => {
      setOpen(false)
      window.dispatchEvent(new CustomEvent('app-notify', {
        detail: [`“${name}” was deleted${r.deletedEntries ? `, with ${r.deletedEntries} register ${r.deletedEntries === 1 ? 'entry' : 'entries'}` : ''} (a copy is kept in the history)`],
      }))
      qc.invalidateQueries()
      nav(afterDelete, { replace: true })
    },
  })
  if (!isAdmin) return null
  const deletable = (check.data?.ownEntries ?? []).filter((e) => !e.hasCertificate)
  const ready = typed.trim() === 'DELETE'

  return (
    <>
      <Button color="error" startIcon={<Trash2 size={17} />} onClick={() => { setTyped(''); setWithEntries(true); del.reset(); setOpen(true) }}>Delete</Button>
      <Dialog open={open} onClose={() => !del.isPending && setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Delete the member “{name}”?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            Members are normally kept: for a death or a transfer, change the status instead. Delete only a person entered by mistake or twice.
          </Typography>
          {check.isLoading && <Typography variant="body2">Checking what is linked to this member…</Typography>}
          {check.error && <Alert severity="error">{check.error.message}</Alert>}
          {check.data && (
            <>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Before you delete</Typography>
              <List dense disablePadding>
                {check.data.warnings.map((w, i) => (
                  <ListItem key={i} disableGutters sx={{ alignItems: 'flex-start' }}>
                    <ListItemIcon sx={{ minWidth: 30, mt: '3px', color: 'warning.main' }}><AlertTriangle size={17} /></ListItemIcon>
                    <ListItemText primary={w} slotProps={{ primary: { variant: 'body2' } }} />
                  </ListItem>
                ))}
              </List>
              {deletable.length > 0 && (
                <FormControlLabel sx={{ mt: 0.5 }} control={<Checkbox checked={withEntries} onChange={(e) => setWithEntries(e.target.checked)} />}
                  label={<Typography variant="body2">Also delete this member's {deletable.length === 1 ? 'register entry' : `${deletable.length} register entries`} ({[...new Set(deletable.map((e) => e.register))].join(', ')})</Typography>} />
              )}
              <Box sx={{ mt: 2 }}>
                <Typography variant="body2" sx={{ mb: 0.75 }}>Type <b>DELETE</b> to confirm.</Typography>
                <TextField size="small" fullWidth autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE"
                  onKeyDown={(e) => { if (e.key === 'Enter' && ready && !del.isPending) del.mutate() }} />
              </Box>
            </>
          )}
          {del.error && <Alert severity="error" sx={{ mt: 2 }}>{del.error.message}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={del.isPending}>Cancel</Button>
          <Button color="error" variant="contained" startIcon={<Trash2 size={16} />} onClick={() => del.mutate()} disabled={!ready || !check.data || del.isPending}>
            {del.isPending ? 'Deleting…' : 'Delete member'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
