import { setField } from '../exclusive'
import { Fragment, useState, type ReactNode } from 'react'
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Divider, Snackbar, Stack, Typography } from '@mui/material'
import EditIcon from '@mui/icons-material/EditOutlined'
import HistoryIcon from '@mui/icons-material/HistoryOutlined'
import { ApiError, api, qs } from '../api'
import { useFamilyPhone } from '../familyPhone'
import { useAuth } from '../auth'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { FieldInput, FieldValue } from '../components/fields'
import { IssueCertificateButton } from '../components/certificates'
import { HistoryDialog } from '../components/history'
import { DeleteRecordButton } from '../components/deleteRecord'
import { RegisterEditor, usesRegisterEditor } from '../components/RegisterEditor'
import { RegisterSheetView } from '../components/RegisterSheetView'
import { OrderImageInput, OrderImageView, saveOrderImage } from '../components/OrderImage'
import WardDashboard from './WardDashboard'
import { listPath, recordPath, useModule, type FieldDef, type ModuleDef, type RecordData } from '../meta'

/** Generic record screen: /m/:module/new, /m/:module/:id and /m/:module/:id/edit */
export default function ModuleRecord({ mode }: { mode: 'view' | 'edit' | 'new' }) {
  const { module: key, id } = useParams()
  const { module, isLoading, error } = useModule(key)
  if (isLoading) return <Loading />
  if (error || !module) return <ErrorBox error={error ?? new Error('Unknown module.')} />
  // A ward opens its own page: the ward at a glance (families, members, age groups, sacraments …)
  if (mode === 'view' && module.key === 'wards') return <WardDashboard id={id!} />
  return mode === 'new' ? <NewRecord m={module} /> : <Existing m={module} id={id!} edit={mode === 'edit'} />
}

/** New record; when opened from a member or family (?fromParishioner= / ?fromFamily=), the form is pre-filled from them. */
function NewRecord({ m }: { m: ModuleDef }) {
  const [sp] = useSearchParams()
  const parishionerId = sp.get('fromParishioner')
  const familyId = sp.get('fromFamily')
  const prefill = useQuery({
    queryKey: ['prefill', m.key, parishionerId, familyId],
    queryFn: () => api.get<Record<string, unknown>>(`/prefill/${m.key}${qs({ parishionerId, familyId })}`),
    // registers always: a new entry starts with the parish name and diocese from Parish settings (and, from a member or
    // family, their details too)
    enabled: !!(parishionerId || familyId) || usesRegisterEditor(m),
    retry: false,
  })
  if (prefill.isLoading) return <Loading />
  return (
    <>
      {prefill.error && <Alert severity="warning" sx={{ mb: 2 }}>Could not pre-fill the form ({prefill.error.message}). Please fill it in by hand.</Alert>}
      {usesRegisterEditor(m)
        ? <RegisterEditor m={m} initial={prefill.data ?? undefined} />
        : <RecordForm m={m} initial={prefill.data ?? undefined} />}
    </>
  )
}

function Existing({ m, id, edit }: { m: ModuleDef; id: string; edit: boolean }) {
  const rec = useQuery({ queryKey: ['m', m.key, id], queryFn: () => api.get<RecordData>(`/m/${m.key}/${id}`) })
  if (rec.isLoading) return <Loading />
  if (rec.error || !rec.data) return <ErrorBox error={rec.error} />
  if (edit) return usesRegisterEditor(m) ? <RegisterEditor m={m} record={rec.data} /> : <RecordForm m={m} record={rec.data} />
  return <RecordView m={m} r={rec.data}>{m.key === 'tombs' && <OrderImageView module="tombs" recordId={rec.data.id} />}</RecordView>
}


/** Groups fields into sections (a field with `section` starts a new one). */
/**
 * Confirmation entries from before the godfather and godmother were kept apart have only the old combined sponsor
 * ("Name of godfather / godmother"), which the certificate prints as one "Godfather / Godmother" line. While the separate
 * godfather and godmother are empty, that combined value is shown (and edited) in their place, as the certificate has it.
 */
export function withLegacyGodparent(fields: FieldDef[], r: RecordData | Record<string, unknown>): FieldDef[] {
  const combined = fields.find((f) => f.key === 'godparent')
  const blank = (k: string) => r[k] === null || r[k] === undefined || String(r[k]).trim() === ''
  if (!combined || blank('godparent') || !blank('godfather') || !blank('godmother')) return fields
  return fields.flatMap((f) => f.key === 'godfather' ? [{ ...combined, label: 'Godfather / Godmother', hidden: false, hideOnNew: false }]
    : f.key === 'godmother' || f.key === 'godparent' ? [] : [f])
}

export function sections(fields: FieldDef[]): { title: string | null; fields: FieldDef[] }[] {
  const out: { title: string | null; fields: FieldDef[] }[] = []
  for (const f of fields) {
    if (f.section || out.length === 0) out.push({ title: f.section, fields: [] })
    out[out.length - 1].fields.push(f)
  }
  return out
}

const grid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }

export function RecordView({ m, r, actions, children }: { m: ModuleDef; r: RecordData; actions?: ReactNode; children?: ReactNode }) {
  const { isAdmin } = useAuth()
  const [history, setHistory] = useState(false)
  const title = (r._title as string) || m.singular
  const subtitle = m.subtitleField ? (r[m.subtitleField] as string | null) : null

  const detailsCard = (
      <Card>
      <CardContent>
        {sections(withLegacyGodparent(m.fields, r)).map((g) => ({ ...g, fields: g.fields.filter((f) => !f.hidden) })).filter((g) => g.fields.length > 0).map((s, i) => (
          <Fragment key={i}>
            {i > 0 && <Divider sx={{ my: 2 }} />}
            {s.title && <Typography variant="overline" color="text.secondary">{s.title}</Typography>}
            <Box sx={grid}>
              {s.fields.map((f) => (
                <Box key={f.key} sx={f.wide || f.type === 'LongText' ? { gridColumn: '1 / -1' } : undefined}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{f.label}</Typography>
                  <Typography variant="body2" component="div" sx={{ whiteSpace: 'pre-wrap' }}><FieldValue field={f} record={r} /></Typography>
                </Box>
              ))}
            </Box>
          </Fragment>
        ))}
      </CardContent>
    </Card>
  )

  return (
    <>
      <PageHeader title={title} subtitle={subtitle ?? undefined} actions={
        <>
          {actions}
          {m.certificates.length > 0 && <IssueCertificateButton types={m.certificates} record={r} module={m.key} />}
          {m.canEdit && <Button variant="outlined" startIcon={<EditIcon />} component={RouterLink} to={`/m/${m.key}/${r.id}/edit`}>Edit</Button>}
          {isAdmin && <Button startIcon={<HistoryIcon />} onClick={() => setHistory(true)}>History</Button>}
          <DeleteRecordButton moduleKey={m.key} id={r.id} title={title} afterDelete={listPath(m)} />
        </>
      } />
      {/* a register entry is shown as its certificate; every field is under "All details" */}
      {usesRegisterEditor(m) ? <RegisterSheetView m={m} r={r} details={detailsCard} /> : detailsCard}
      {children}
      {history && <HistoryDialog entityId={r.id} title={title} onClose={() => setHistory(false)} />}
    </>
  )
}

export function RecordForm({ m, record, initial }: { m: ModuleDef; record?: RecordData; initial?: Record<string, unknown> }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  const isNew = !record
  // New records can be pre-filled from the URL, e.g. /m/parishioners/new?familyId=…
  const [form, setForm] = useState<Record<string, unknown>>(() => {
    if (record) return { ...record }
    const init: Record<string, unknown> = { ...(initial ?? {}) }
    for (const f of m.fields) {
      const v = sp.get(f.key)
      if (v !== null) init[f.key] = f.type === 'Integer' || f.type === 'Year' || f.type === 'Decimal' ? Number(v) : f.type === 'Bool' ? v === 'true' : v
      const t = sp.get(`${f.key}Title`)
      if (t !== null) init[`${f.key}Title`] = t
    }
    return init
  })
  // Family tomb: the family comes from the family page it was opened from (or is already set) and cannot be changed here.
  const [familyLocked] = useState(() => m.key === 'tombs' && (!isNew || !!(initial?.familyId ?? sp.get('familyId'))))
  // Members: an empty Phone No. is filled from the family's phone (on Edit too)
  useFamilyPhone(m.key === 'parishioners' ? form : {}, (phone) => setForm((x) => ({ ...x, phone })))
  const [saved, setSaved] = useState(false)
  // Family tomb: the photo of the order, saved with the record
  const hasOrderImage = m.key === 'tombs'
  const [orderFile, setOrderFile] = useState<File | null>(null)
  const [orderRemove, setOrderRemove] = useState(false)
  const save = useMutation({
    mutationFn: async () => {
      const body = Object.fromEntries(m.fields.filter((f) => !f.readOnly).map((f) => [f.key, form[f.key] ?? null]))
      const res = await (isNew ? api.post<{ id: string; notes?: string[] }>(`/m/${m.key}`, body) : api.put<{ id: string; notes?: string[] }>(`/m/${m.key}/${record!.id}`, body))
      if (hasOrderImage) await saveOrderImage(m.key, res.id, orderFile, orderRemove)
      return res
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['m', m.key] })
      qc.invalidateQueries({ queryKey: ['lookup'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      setSaved(true)
      // Tell the user what else the save did (e.g. the member record was updated from a register entry).
      if (res.notes?.length) window.dispatchEvent(new CustomEvent('app-notify', { detail: res.notes }))
      const back = sp.get('returnTo')
      nav(back && back.startsWith('/') ? back : recordPath(m, res.id), { replace: true })
    },
  })
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const title = isNew ? `New ${m.singular.toLowerCase()}` : `Edit: ${(record!._title as string) || m.singular}`

  return (
    <>
      <PageHeader title={title} />
      <Card component="form" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <CardContent>
          {save.error && <Alert severity="error" sx={{ mb: 2 }}>{Object.keys(errors).length ? 'Please correct the highlighted fields.' : save.error.message}</Alert>}
          {/* a new record leaves out the fields marked hideOnNew (still saved if passed in, e.g. the member link) */}
          {sections(m.fields).map((g) => ({ ...g, fields: g.fields.filter((f) => !f.hidden && (!isNew || !f.hideOnNew)) })).filter((g) => g.fields.length > 0).map((s, i) => (
            <Fragment key={i}>
              {s.title && <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mt: i ? 2 : 0, mb: 1 }}>{s.title}</Typography>}
              <Box sx={grid}>
                {s.fields.map((f) => (
                  <Box key={f.key} sx={f.wide || f.type === 'LongText' ? { gridColumn: '1 / -1' } : undefined}>
                    <FieldInput field={familyLocked && f.key === 'familyId' ? { ...f, readOnly: true } : f} value={form[f.key]} error={errors[f.key]?.[0]} record={form}
                      refTitle={form[`${f.key}Title`] as string | null}
                      onChange={(v) => setForm((x) => setField(x, f.key, v))} />
                  </Box>
                ))}
              </Box>
            </Fragment>
          ))}
          {hasOrderImage && (
            <Box sx={{ mt: 2.5 }}>
              <OrderImageInput module={m.key} recordId={record?.id} file={orderFile} onFile={setOrderFile} remove={orderRemove} onRemove={setOrderRemove} />
            </Box>
          )}
          <Stack direction="row" spacing={1} sx={{ mt: 3, justifyContent: 'flex-end' }}>
            <Button onClick={() => nav(-1)} disabled={save.isPending}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
          </Stack>
        </CardContent>
      </Card>
      <Snackbar open={saved} autoHideDuration={2500} onClose={() => setSaved(false)} message="Saved" />
    </>
  )
}
