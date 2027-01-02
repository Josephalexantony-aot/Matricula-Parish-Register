import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, CardActionArea, CardContent, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, Divider,
  FormControlLabel, MenuItem, Stack, TextField, Typography,
} from '@mui/material'
import { ArrowLeft, Home, Plane, Printer, Users } from 'lucide-react'
import { ApiError, api, type FamilyDetail } from '../api'
import { templates, type CertificateBundle } from '../certificates'
import { HideEmptyRows } from '../certificates/layout'
import { DateInput } from './DateInput'
import { ErrorBoundary } from './ErrorBoundary'
import { todayIso } from '../format'

type Step = 'choose' | 'full' | 'pick' | 'other' | 'newFamily'
type Mode = 'Full' | 'Members' | 'NewFamily'
interface Ward { id: string; wardNo: number | null; name: string }

/** The people who are still part of the family (they can be transferred). */
const living = (f: FamilyDetail) => f.members.filter((m) => !['Deceased', 'TransferredOut', 'MarriedOut'].includes(m.status))

/**
 * Opened fresh each time (the page renders it only while open).
 * Transfer family (from the family's page): the whole family to another parish, some members to another parish, or some
 * members as a new family in this parish. The certificate is previewed first; the transfer is saved in one step, and only
 * then is the Transfer Certificate issued and opened to print.
 */
export function TransferFamilyDialog({ family, open, onClose }: { family: FamilyDetail; open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const people = useMemo(() => living(family), [family])
  const [step, setStep] = useState<Step>('choose')
  const [picked, setPicked] = useState<string[]>([])
  const [newHeadId, setNewHeadId] = useState('')
  const [date, setDate] = useState(todayIso())
  const [toParish, setToParish] = useState('')
  const [toDiocese, setToDiocese] = useState('')
  const [remarks, setRemarks] = useState('')
  const [regNo, setRegNo] = useState('')
  const [nf, setNf] = useState({ name: family.name, familyNo: '', wardId: '', houseNo: '', phone: family.phone ?? '', headId: '' })

  const mode: Mode = step === 'full' ? 'Full' : step === 'newFamily' ? 'NewFamily' : 'Members'
  const chosen = people.filter((p) => picked.includes(p.id))
  const headLeaving = mode !== 'Full' && chosen.some((p) => p.isFamilyHead)
  const staying = people.filter((p) => !picked.includes(p.id))
  const allPicked = picked.length > 0 && picked.length >= people.length
  const body = {
    mode, memberIds: mode === 'Full' ? null : picked, newHeadId: headLeaving ? newHeadId || null : null,
    dateOfTransfer: date, toParish, toDiocese, remarks, registrationNo: regNo,
    newFamily: mode === 'NewFamily' ? { name: nf.name, familyNo: nf.familyNo ? Number(nf.familyNo) : null, wardId: nf.wardId || null, houseNo: nf.houseNo || null, phone: nf.phone || null, address: null, headId: nf.headId || null } : null,
  }
  const showPreview = step === 'full' || step === 'other' || step === 'newFamily'
  const preview = useQuery({
    queryKey: ['transfer-preview', family.id, JSON.stringify(body)],
    queryFn: () => api.post<CertificateBundle>(`/families/${family.id}/transfer/preview`, body),
    enabled: open && showPreview,
    placeholderData: (x) => x,
  })
  const wards = useQuery({ queryKey: ['wards-all'], queryFn: () => api.get<{ items: Ward[] }>('/m/wards?pageSize=100000&sort=wardNo&desc=false'), enabled: step === 'newFamily' })

  const save = useMutation({
    mutationFn: async () => {
      const r = await api.post<{ transferId: string; newFamilyId: string | null }>(`/families/${family.id}/transfer`, body)
      // saved: now the certificate is issued
      const cert = await api.post<{ id: string }>('/certificates/issue', { type: 'transfer', recordId: r.transferId, party: null, issueDate: date, signedBy: null, issuedBy: 'Vicar', receivedBy: null, remarks: null })
      return { ...r, certId: cert.id }
    },
    onSuccess: (r) => {
      qc.invalidateQueries()
      onClose()
      const back = `/families/${r.newFamilyId ?? family.id}`
      nav(`/certificates/${r.certId}/print?back=${encodeURIComponent(back)}`)
    },
  })
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const blocked = (mode !== 'Full' && (picked.length === 0 || allPicked)) || (headLeaving && !newHeadId) || (mode === 'NewFamily' && !nf.name.trim())
  const Template = templates.transfer

  const option = (icon: React.ReactNode, title: string, text: string, go: () => void, disabled = false) => (
    <Card variant="outlined" sx={{ flex: 1, opacity: disabled ? 0.5 : 1 }}>
      <CardActionArea onClick={go} disabled={disabled} sx={{ height: '100%' }}>
        <CardContent>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 0.75 }}>{icon}<Typography sx={{ fontWeight: 700 }}>{title}</Typography></Stack>
          <Typography variant="body2" color="text.secondary">{text}</Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  )
  const transferFields = (toOther: boolean) => (
    <Stack spacing={1.5}>
      <DateInput label="Date of transfer" value={date} onChange={(v) => setDate(v ?? todayIso())} />
      {toOther && <TextField size="small" label="To parish" value={toParish} onChange={(e) => setToParish(e.target.value)} />}
      {toOther && <TextField size="small" label="To diocese" value={toDiocese} onChange={(e) => setToDiocese(e.target.value)} />}
      <TextField size="small" label="Registration No. (Transfer Register)" value={regNo} onChange={(e) => setRegNo(e.target.value)} />
      <TextField size="small" label="Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} multiline minRows={2} />
    </Stack>
  )
  const headPicker = headLeaving && (
    <Alert severity="warning" sx={{ '& .MuiAlert-message': { width: '100%' } }}>
      The head of the family is leaving. Choose the new head for the members who stay.
      <TextField select size="small" fullWidth label="New head of the family" value={newHeadId} onChange={(e) => setNewHeadId(e.target.value)} sx={{ mt: 1, bgcolor: 'background.paper' }}>
        {staying.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}{p.familyPosition ? ` · ${p.familyPosition}` : ''}</MenuItem>)}
      </TextField>
    </Alert>
  )

  return (
    <Dialog open={open} onClose={() => !save.isPending && onClose()} maxWidth={showPreview ? 'xl' : 'sm'} fullWidth>
      <DialogTitle>
        {step !== 'choose' && <Button size="small" startIcon={<ArrowLeft size={16} />} onClick={() => setStep(step === 'other' || step === 'newFamily' ? 'pick' : 'choose')} sx={{ mr: 1 }} disabled={save.isPending}>Back</Button>}
        Transfer family: {family.name}
      </DialogTitle>
      <DialogContent dividers>
        {step === 'choose' && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            {option(<Plane size={20} />, 'Transfer the full family', `The family and its ${people.length} ${people.length === 1 ? 'member' : 'members'} leave the parish; all become Transferred.`, () => setStep('full'), people.length === 0)}
            {option(<Users size={20} />, 'Transfer a few members', 'Choose the members who leave: to another parish, or as a new family in this parish.', () => setStep('pick'), people.length < 2)}
          </Stack>
        )}

        {step === 'pick' && (
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">Choose the members who are leaving.</Typography>
            <Box>
              {people.map((p) => (
                <FormControlLabel key={p.id} sx={{ display: 'flex' }}
                  control={<Checkbox checked={picked.includes(p.id)} onChange={(e) => setPicked((x) => (e.target.checked ? [...x, p.id] : x.filter((y) => y !== p.id)))} />}
                  label={<Typography variant="body2"><b>{p.name}</b>{p.familyPosition ? ` · ${p.familyPosition}` : ''}{p.isFamilyHead ? ' · Head of family' : ''}</Typography>} />
              ))}
            </Box>
            {allPicked && <Alert severity="warning">All the members are chosen. Use <b>Transfer the full family</b> instead, so the family is not left empty.</Alert>}
            {headPicker}
            <Divider />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {option(<Home size={20} />, 'Transfer as a new family to this parish', 'They become a new family here (moved with all their records); everyone stays Active.', () => { setNf((x) => ({ ...x, headId: chosen.find((p) => p.isFamilyHead)?.id ?? chosen[0]?.id ?? '' })); setStep('newFamily') }, picked.length === 0 || allPicked || (headLeaving && !newHeadId))}
              {option(<Plane size={20} />, 'Transfer the members to another parish', 'Only the chosen members become Transferred; the family stays.', () => setStep('other'), picked.length === 0 || allPicked || (headLeaving && !newHeadId))}
            </Stack>
          </Stack>
        )}

        {showPreview && (
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: '340px 1fr' }, alignItems: 'start' }}>
            <Stack spacing={2}>
              {step === 'full' && <Alert severity="info">The family and all its {people.length} members will be marked <b>Transferred</b>.</Alert>}
              {step === 'other' && <Alert severity="info">{chosen.length} {chosen.length === 1 ? 'member' : 'members'} will be marked <b>Transferred</b>; the family stays Active{headLeaving ? ` with ${staying.find((p) => p.id === newHeadId)?.name} as head` : ''}.</Alert>}
              {step === 'newFamily' && (
                <Stack spacing={1.5}>
                  <Alert severity="info">A new family is made in this parish with {chosen.map((p) => p.name).join(', ')}. They move with all their records; everyone stays Active.</Alert>
                  <Typography variant="overline" color="text.secondary">The new family</Typography>
                  <TextField size="small" label="Family (house) name" required value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} error={!!errors['newFamily.name']} helperText={errors['newFamily.name']?.[0]} />
                  <TextField size="small" label="Athmasthithi No." value={nf.familyNo} onChange={(e) => setNf({ ...nf, familyNo: e.target.value.replace(/\D/g, '') })} error={!!errors['newFamily.familyNo']} helperText={errors['newFamily.familyNo']?.[0]} />
                  <TextField select size="small" label="Ward" value={nf.wardId} onChange={(e) => setNf({ ...nf, wardId: e.target.value })} helperText="Empty: the same ward as now.">
                    <MenuItem value="">—</MenuItem>
                    {(wards.data?.items ?? []).map((w) => <MenuItem key={w.id} value={w.id}>{w.wardNo ? `${w.wardNo}. ` : ''}{w.name}</MenuItem>)}
                  </TextField>
                  <TextField size="small" label="House No." value={nf.houseNo} onChange={(e) => setNf({ ...nf, houseNo: e.target.value })} />
                  <TextField size="small" label="Phone No." value={nf.phone} onChange={(e) => setNf({ ...nf, phone: e.target.value })} />
                  <TextField select size="small" label="Head of the new family" value={nf.headId} onChange={(e) => setNf({ ...nf, headId: e.target.value })}>
                    {chosen.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                  </TextField>
                  <Divider />
                </Stack>
              )}
              <Typography variant="overline" color="text.secondary">Transfer</Typography>
              {transferFields(step !== 'newFamily')}
              {save.error && <Alert severity="error">{Object.keys(errors).length ? 'Please correct the highlighted details.' : save.error.message}</Alert>}
            </Stack>
            <Box sx={{ overflow: 'auto', bgcolor: 'rgba(var(--accent-rgb), 0.06)', borderRadius: 2, p: 2 }}>
              {preview.error && <Alert severity="error">{preview.error.message}</Alert>}
              {preview.data && Template && (
                <Box sx={{ width: 'fit-content', mx: 'auto', transform: 'scale(0.8)', transformOrigin: 'top center', mb: '-20%' }}>
                  <ErrorBoundary what="The certificate" compact>
                    <HideEmptyRows.Provider value><Template b={preview.data} s={preview.data.source ?? {}} /></HideEmptyRows.Provider>
                  </ErrorBoundary>
                </Box>
              )}
            </Box>
          </Box>
        )}
      </DialogContent>
      {showPreview && (
        <DialogActions>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => save.mutate()} disabled={blocked || save.isPending}>
            {save.isPending ? 'Saving…' : step === 'newFamily' ? 'Create the family and issue the certificate' : 'Transfer and issue the certificate'}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  )
}
