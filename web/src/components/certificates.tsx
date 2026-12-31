import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material'
import PrintIcon from '@mui/icons-material/PrintOutlined'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import { ApiError, api, type Settings } from '../api'
import { useAuth } from '../auth'
import { todayIso } from '../format'
import { DateInput } from './DateInput'
import type { CertificateTypeRef, RecordData } from '../meta'
import { CertificatePreview } from './CertificatePreview'

/**
 * "Issue certificate" action on records that can produce certificates (one button, or a menu when several types apply).
 * Opens the certificate window (the certificate as it prints, its details to correct, then issue straight to the print page).
 */
export function IssueCertificateButton({ types, record, module }: { types: CertificateTypeRef[]; record: RecordData; module: string }) {
  const { canEdit } = useAuth()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [type, setType] = useState<CertificateTypeRef | null>(null)
  if (!canEdit || types.length === 0) return null
  return (
    <>
      {types.length === 1
        ? <Button variant="contained" startIcon={<PrintIcon />} onClick={() => setType(types[0])}>{types[0].name}</Button>
        : <Button variant="contained" startIcon={<PrintIcon />} endIcon={<ArrowDropDownIcon />} onClick={(e) => setAnchor(e.currentTarget)}>Issue certificate</Button>}
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {types.map((t) => <MenuItem key={t.key} onClick={() => { setAnchor(null); setType(t) }}>{t.name}</MenuItem>)}
      </Menu>
      {type && <CertificatePreview type={type} module={module} recordId={record.id} onClose={() => setType(null)} />}
    </>
  )
}

/** `party` pre-selects Groom/Bride; `onIssued` runs after the certificate is issued (the print screen opens in a new tab). */
export function IssueDialog({ type, record, onClose, party: initialParty, onIssued, signedBy: initialSigner, issuedBy: initialIssuedBy }: {
  type: CertificateTypeRef; record: RecordData; onClose: () => void; party?: string; onIssued?: () => void
  /** chosen in the certificate preview */
  signedBy?: string; issuedBy?: 'Vicar' | 'Asst. Vicar'
}) {
  const qc = useQueryClient()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const [issueDate, setIssueDate] = useState(todayIso())
  const [issuedBy, setIssuedBy] = useState<'Vicar' | 'Asst. Vicar'>(initialIssuedBy ?? 'Vicar')
  const [signedBy, setSignedBy] = useState<string | null>(initialSigner ?? null)
  const [party, setParty] = useState<string>(initialParty && type.parties?.includes(initialParty) ? initialParty : type.parties?.[0] ?? '')
  const [receivedBy, setReceivedBy] = useState('')
  const [remarks, setRemarks] = useState('')
  const defaultSigner = issuedBy === 'Vicar' ? settings.data?.vicarName : settings.data?.assistantVicarName
  const signer = signedBy ?? defaultSigner ?? ''

  const issue = useMutation({
    mutationFn: () => api.post<{ id: string; serialNo: number }>('/certificates/issue', {
      type: type.key, recordId: record.id, party: type.parties ? party : null, issueDate, signedBy: signer, issuedBy, receivedBy, remarks,
    }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['stats'] })
      qc.invalidateQueries({ queryKey: ['certificates'] })
      window.open(`/certificates/${c.id}/print`, '_blank')
      onIssued?.()
      onClose()
    },
  })
  const errs = issue.error instanceof ApiError ? issue.error.fieldErrors : {}
  const { isAdmin } = useAuth()
  const settingsMissing = settings.isSuccess && !settings.data?.parishName?.trim()

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{type.name}</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2 }}>From: <b>{(record._title as string) ?? ''}</b></Typography>
        {/* Certificates print the parish heading, so the parish details must be set first. */}
        {(settingsMissing || errs.settings) && (
          <Alert severity="warning" sx={{ mb: 2 }}
            action={isAdmin && <Button color="inherit" size="small" component={RouterLink} to="/settings" onClick={onClose} sx={{ whiteSpace: 'nowrap', alignSelf: 'center' }}>Open settings</Button>}>
            The parish details (name, place, diocese, vicar) are not filled in yet. They are printed on every certificate
            {isAdmin ? ' — enter them in Parish settings first.' : ' — ask the vicar to enter them in Parish settings.'}
          </Alert>
        )}
        {issue.error && !errs.settings && <Alert severity="error" sx={{ mb: 2 }}>{issue.error.message}</Alert>}
        <Stack spacing={2} sx={{ pt: 1 }}>
          {type.parties && (
            <TextField select label="Certificate for" value={party} onChange={(e) => setParty(e.target.value)} error={!!errs.party} helperText={errs.party?.[0]}>
              {type.parties.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
            </TextField>
          )}
          <DateInput label="Issue date" value={issueDate} onChange={(v) => setIssueDate(v ?? '')} />
          <Stack direction="row" spacing={2}>
            <TextField select label="Issued by" value={issuedBy} onChange={(e) => { setIssuedBy(e.target.value as 'Vicar' | 'Asst. Vicar'); setSignedBy(null) }} sx={{ minWidth: 160 }}>
              <MenuItem value="Vicar">Vicar</MenuItem>
              <MenuItem value="Asst. Vicar">Asst. Vicar</MenuItem>
            </TextField>
            <TextField label="Signed by (name)" value={signer} onChange={(e) => setSignedBy(e.target.value)} helperText="Defaults to the name in Parish settings." />
          </Stack>
          <TextField label="Received by" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} />
          <TextField label="Purpose / remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} multiline minRows={2} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => issue.mutate()} disabled={issue.isPending || !issueDate || settingsMissing}>{issue.isPending ? 'Issuing…' : 'Issue & print'}</Button>
      </DialogActions>
    </Dialog>
  )
}
