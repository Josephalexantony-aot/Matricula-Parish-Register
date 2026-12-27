import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Alert, Box, Button, Card, CardContent, FormControlLabel, Snackbar, Switch, TextField, Typography } from '@mui/material'
import { ApiError, api, type Settings } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'

const empty: Settings = {
  parishName: '', churchName: null, place: null, address: null, forane: null, diocese: null, rite: null, phone: null, email: null,
  vicarName: null, assistantVicarName: null, printLetterhead: true, letterheadTopMarginMm: 43, certificateBorder: true, legacyParishId: null,
}

export default function SettingsPage() {
  const qc = useQueryClient()
  const nav = useNavigate()
  const { data, isLoading, error } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const [form, setForm] = useState<Settings>(empty)
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (data) setForm({ ...empty, ...data }) }, [data])

  const save = useMutation({
    mutationFn: (s: Settings) => api.put<Settings>('/settings', s),
    onSuccess: (s) => { qc.setQueryData(['settings'], s); qc.invalidateQueries({ queryKey: ['stats'] }); setSaved(true); nav('/') },  // back to Home
  })
  if (isLoading) return <Loading />
  if (error) return <ErrorBox error={error} />

  const fieldErr = (k: string) => (save.error instanceof ApiError ? save.error.fieldErrors[k]?.[0] : undefined)
  const bind = (k: keyof Settings, help?: string) => ({
    value: (form[k] as string | number | null) ?? '',
    error: !!fieldErr(k),
    helperText: fieldErr(k) ?? help,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value })),
  })
  const grid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }

  return (
    <>
      <PageHeader title="Parish settings" subtitle="These details appear on every certificate." />
      <Card component="form" sx={{ maxWidth: 860 }} onSubmit={(e) => { e.preventDefault(); save.mutate({ ...form, letterheadTopMarginMm: Number(form.letterheadTopMarginMm) || 0 }) }}>
        <CardContent>
          {save.error && !Object.keys((save.error as ApiError).fieldErrors ?? {}).length && <Alert severity="error" sx={{ mb: 2 }}>{save.error.message}</Alert>}
          {/* Forane, rite, vicar and assistant vicar are no longer edited here; their saved values are kept (and still printed) */}
          <Typography variant="overline" color="text.secondary">Parish</Typography>
          <Box sx={grid}>
            <TextField label="Parish ID" type="number" value={form.legacyParishId ?? ''} error={!!fieldErr('legacyParishId')}
              helperText={fieldErr('legacyParishId') ?? (data?.legacyParishId ? 'From the old system' : 'Not set yet — enter it if the diocese has given one')}
              onChange={(e) => setForm((f) => ({ ...f, legacyParishId: e.target.value === '' ? null : Number(e.target.value) }))} />
            <TextField label="Church name" {...bind('churchName', "e.g. St. Mary's Forane Church")} />
            <TextField label="Parish" required {...bind('place', 'Also used as the parish name (sidebar, certificate heading)')} />
            <TextField label="Diocese" {...bind('diocese')} />
            <TextField label="Phone" {...bind('phone')} />
            <TextField label="Email" type="email" {...bind('email')} />
            <TextField label="Address" {...bind('address')} multiline minRows={2} sx={{ gridColumn: '1 / -1' }} />
          </Box>
          <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mt: 3 }}>Certificate printing</Typography>
          <Box sx={grid}>
            <FormControlLabel
              control={<Switch checked={form.printLetterhead} onChange={(e) => setForm((f) => ({ ...f, printLetterhead: e.target.checked }))} />}
              label={form.printLetterhead ? 'Print the parish heading (plain paper)' : 'Pre-printed letterhead paper (leave the top blank)'} />
            {!form.printLetterhead
              ? <TextField label="Blank space at the top (mm)" type="number" {...bind('letterheadTopMarginMm', 'The old system used 43 mm')} />
              : <Box />}
            <FormControlLabel
              control={<Switch checked={form.certificateBorder} onChange={(e) => setForm((f) => ({ ...f, certificateBorder: e.target.checked }))} />}
              label="Border around certificates" />
          </Box>
          <Box sx={{ mt: 3, textAlign: 'right' }}>
            <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
          </Box>
        </CardContent>
      </Card>
      <Snackbar open={saved} autoHideDuration={3000} onClose={() => setSaved(false)} message="Settings saved" />
    </>
  )
}
