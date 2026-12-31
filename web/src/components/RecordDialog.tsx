import { setField } from '../exclusive'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'
import { ApiError, api } from '../api'
import { FieldInput } from './fields'
import type { FieldDef, ModuleDef } from '../meta'
import { sections } from '../pages/ModuleRecord'

/**
 * A small modal form for adding a record without opening a full page: a ward (number and name), or a family with its
 * essential details. Same checks and save as the full form; closes on Save or Cancel.
 *
 * `fieldKeys` limits (and orders) the fields shown — the rest can be filled in later on the record's own page;
 * `initial` pre-fills values (for a reference field also pass `<key>Title`, the text shown, e.g. the ward's name);
 * `onSaved` runs after a successful save (e.g. to open the new record).
 */
export function NewRecordDialog({ m, open, onClose, fieldKeys, initial, onSaved, columns = 1, note }: {
  m: ModuleDef; open: boolean; onClose: () => void
  fieldKeys?: string[]; initial?: Record<string, unknown>; onSaved?: (id: string) => void
  columns?: 1 | 2; note?: string
}) {
  const qc = useQueryClient()
  const [form, setForm] = useState<Record<string, unknown>>({})
  const editable = m.fields.filter((f) => !f.readOnly && !f.hidden)
  const fields = fieldKeys ? fieldKeys.map((k) => editable.find((f) => f.key === k)).filter((f) => f !== undefined) : editable
  // Values typed by the user win over the pre-filled ones.
  const values = { ...(initial ?? {}), ...form }
  const save = useMutation({
    mutationFn: () => api.post<{ id: string; notes?: string[] }>(`/m/${m.key}`,
      Object.fromEntries(fields.filter((f) => values[f.key] !== undefined).map((f) => [f.key, values[f.key] ?? null]))),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['m', m.key] })
      qc.invalidateQueries({ queryKey: ['lookup'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      if (m.key === 'families') qc.invalidateQueries({ queryKey: ['families'] })
      if (res.notes?.length) window.dispatchEvent(new CustomEvent('app-notify', { detail: res.notes }))
      close()
      onSaved?.(res.id)
    },
  })
  const close = () => { setForm({}); save.reset(); onClose() }
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {}
  // The whole form (no fieldKeys): grouped under the register's own section headings, as on the full page.
  const groups: { title: string | null; fields: FieldDef[] }[] = fieldKeys ? [{ title: null, fields }] : sections(fields)
  const two = columns === 2

  return (
    <Dialog open={open} onClose={() => { if (!save.isPending) close() }} maxWidth={two ? (fieldKeys ? 'sm' : 'md') : 'xs'} fullWidth
      slotProps={{ paper: { component: 'form', onSubmit: (e: React.FormEvent) => { e.preventDefault(); save.mutate() } } as object }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        New {m.singular.toLowerCase()}
        <Typography variant="body2" color="text.secondary">{note ?? 'Fill in the details and save.'}</Typography>
      </DialogTitle>
      <DialogContent>
        {save.error && !Object.keys(errors).length && <Alert severity="error" sx={{ mb: 2 }}>{save.error.message}</Alert>}
        {groups.map((g, gi) => (
          <Box key={gi} sx={{ pt: gi === 0 ? 1.5 : 2.5 }}>
            {g.title && <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1, lineHeight: 1.6 }}>{g.title}</Typography>}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: two ? '1fr 1fr' : '1fr' } }}>
              {g.fields.map((f) => (
                <Box key={f.key} sx={two && (f.wide || f.type === 'LongText') ? { gridColumn: '1 / -1' } : undefined}>
                  <FieldInput field={f} value={values[f.key]} error={errors[f.key]?.[0]} autoFocus={f === fields[0]}
                    refTitle={values[`${f.key}Title`] as string | null}
                    onChange={(v) => setForm((x) => setField(x, f.key, v))} />
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={close} disabled={save.isPending}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  )
}
