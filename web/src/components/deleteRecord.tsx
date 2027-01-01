import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { Trash2 } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { useMeta } from '../meta'

/** Extra guidance shown before deleting, for records that are usually ended a different way. */
const NOTES: Record<string, string> = {
  families: 'Families are normally kept: if the family moved away, set its status to “Transferred out” instead. Delete only a family entered by mistake. A family with members cannot be deleted — move or delete the members first.',
  parishioners: 'Members are normally kept: for a death or a transfer, change the status (or add a death register entry) instead. Delete only a person entered by mistake or twice.',
}

/**
 * Administrator-only delete with confirmation. Without afterDelete the page stays where it is and every list on it
 * (Data review, the member's registers …) is refreshed; small draws it as a compact button for a list row. The server refuses (with a reason shown here) when other records or
 * certificates still depend on the record; deleted data stays in the record's history.
 */
export function DeleteRecordButton({ moduleKey, id, title, afterDelete, small }: { moduleKey: string; id: string; title: string; afterDelete?: string; small?: boolean }) {
  const { isAdmin } = useAuth()
  const meta = useMeta()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const m = meta.data?.modules.find((x) => x.key === moduleKey)
  const del = useMutation({
    mutationFn: () => api.del(`/m/${moduleKey}/${id}`),
    onSuccess: () => {
      setOpen(false)
      window.dispatchEvent(new CustomEvent('app-notify', { detail: [`“${title}” was deleted (a copy is kept in the history)`] }))
      if (afterDelete) { qc.invalidateQueries({ queryKey: ['m', moduleKey] }); qc.invalidateQueries({ queryKey: ['stats'] }); qc.invalidateQueries({ queryKey: ['review'] }); nav(afterDelete) }
      else qc.invalidateQueries()   // staying on this page: refresh everything shown on it
    },
  })
  if (!isAdmin || !m?.canDelete) return null
  const singular = m.singular.toLowerCase()

  return (
    <>
      <Button color="error" size={small ? 'small' : 'medium'} startIcon={<Trash2 size={small ? 14 : 17} />} onClick={() => { del.reset(); setOpen(true) }}
        sx={small ? { py: 0, minWidth: 0 } : undefined}>Delete</Button>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Delete this {singular}?</DialogTitle>
        <DialogContent>
          <DialogContentText>“{title}” will be removed. A copy of the deleted data is kept in the history (Activity log).</DialogContentText>
          {NOTES[moduleKey] && <Alert severity="info" sx={{ mt: 2 }}>{NOTES[moduleKey]}</Alert>}
          {del.error && <Alert severity="error" sx={{ mt: 2 }}>{del.error.message}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => del.mutate()} disabled={del.isPending || !!del.error}>Delete</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
