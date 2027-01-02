import { Fragment, useState, type ReactNode } from 'react'
import { TransferFamilyDialog } from '../components/TransferFamily'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DeleteRecordButton } from '../components/deleteRecord'
import { Box, Button, Card, CardContent, Chip, Divider, Link, List, ListItemButton, ListItemText, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import EditIcon from '@mui/icons-material/EditOutlined'
import PersonAddIcon from '@mui/icons-material/PersonAddOutlined'
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react'
import { useAuth } from '../auth'
import { api, type FamilyDetail, type LinkedRegisterEntry } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { FieldValue } from '../components/fields'
import { IssueCertificateButton } from '../components/certificates'
import { age, fmtDate, genderLabel } from '../format'
import { useModule, type FieldDef, type RecordData } from '../meta'

const MAL_FONT = '"Nirmala UI", "Noto Sans Malayalam", "Segoe UI", sans-serif'

/** Labels for person/family statuses (includes the statuses added for legacy parity). */
export const STATUS_LABELS: Record<string, string> = {
  Active: 'Current',
  TempTransferred: 'Temporarily transferred',
  ToTransfer: 'To be transferred',
  TransferredOut: 'Transferred',
  MarriedOut: 'Married out',
  Deceased: 'Deceased',
}

export function StatusTag({ status }: { status: string }) {
  if (!status || status === 'Active') return null
  return <Chip size="small" variant="outlined" color={status === 'Deceased' ? 'default' : 'warning'} label={STATUS_LABELS[status] ?? status} />
}

/** Read-only view of a record's fields, grouped by the module's sections. */
export function FieldSections({ fields, record, skip = [] }: { fields: FieldDef[]; record: RecordData; skip?: string[] }) {
  const groups: { title: string | null; fields: FieldDef[] }[] = []
  for (const f of fields) {
    if (f.section || groups.length === 0) groups.push({ title: f.section, fields: [] })
    if (!skip.includes(f.key) && !f.hidden) groups[groups.length - 1].fields.push(f)
  }
  return (
    <>
      {groups.filter((g) => g.fields.length > 0).map((g, i) => (
        <Fragment key={i}>
          {i > 0 && <Divider sx={{ my: 2 }} />}
          {g.title && <Typography variant="overline" color="text.secondary">{g.title}</Typography>}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
            {g.fields.map((f) => (
              <Box key={f.key} sx={f.wide || f.type === 'LongText' ? { gridColumn: '1 / -1' } : undefined}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{f.label}</Typography>
                <Typography variant="body2" component="div" sx={{ whiteSpace: 'pre-wrap' }}>
                  {f.key === 'aadhaarNo' && typeof record[f.key] === 'string' && record[f.key]
                    // shown masked (the full number is only on the edit form)
                    ? `XXXX XXXX ${String(record[f.key]).replace(/\D/g, '').slice(-4)}`
                    : f.type === 'Select' && typeof record[f.key] === 'string' && STATUS_LABELS[record[f.key] as string] && f.key === 'status'
                    ? STATUS_LABELS[record[f.key] as string]
                    : <FieldValue field={f} record={record} />}
                </Typography>
              </Box>
            ))}
          </Box>
        </Fragment>
      ))}
    </>
  )
}

/** Register entries linked to a person or family; tolerates the endpoint being absent. */
export function useLinkedRegisters(url: string) {
  return useQuery({
    queryKey: ['linked-registers', url],
    queryFn: async () => {
      try { return await api.get<LinkedRegisterEntry[]>(url) ?? [] } catch { return null }
    },
    retry: false,
  })
}

export function RegisterList({ entries, empty }: { entries: LinkedRegisterEntry[]; empty: ReactNode }) {
  if (entries.length === 0) return <Typography variant="body2" color="text.secondary">{empty}</Typography>
  return (
    <List dense disablePadding>
      {entries.map((e) => (
        <ListItemButton key={`${e.module}-${e.id}`} component={RouterLink} to={`/m/${e.module}/${e.id}`}>
          <ListItemText
            primary={`${e.moduleTitle}: ${e.title}`}
            secondary={[fmtDate(e.date), e.role].filter(Boolean).join(' · ') || undefined} />
        </ListItemButton>
      ))}
    </List>
  )
}

/** Shown at once on the family page; the rest open with "Show more" (as on the member page). */
const FAMILY_KEY_FIELDS = ['familyNo', 'name', 'wardId', 'houseNo', 'headPerson', 'phone', 'address', 'economicCategory', 'status']

export default function FamilyDetailPage() {
  const [more, setMore] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const { id } = useParams()
  const nav = useNavigate()
  const { canEdit } = useAuth()
  const { module } = useModule('families')
  const detail = useQuery({ queryKey: ['family', id], queryFn: () => api.get<FamilyDetail>(`/families/${id}`) })
  const rec = useQuery({ queryKey: ['m', 'families', id], queryFn: () => api.get<RecordData>(`/m/families/${id}`) })
  // The family's tomb(s) in the Family Tomb Register: open the tomb if there is one, else the form for a new one.
  const tombs = useQuery({ queryKey: ['m', 'tombs', 'family', id], queryFn: () => api.get<{ total: number; items: RecordData[] }>(`/m/tombs?familyId=${id}&pageSize=5`) })
  if (detail.isLoading || rec.isLoading) return <Loading />
  if (detail.error || !detail.data) return <ErrorBox error={detail.error} />
  const f = detail.data
  const r = rec.data
  const here = encodeURIComponent(`/families/${f.id}`)
  const current = f.members.filter((m) => m.status === 'Active').length

  return (
    <>
      <PageHeader
        title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><span>{f.name}</span><StatusTag status={f.status} /></Stack>}
        subtitle={
          <>
            {[f.familyNo && `Athmasthithi No. ${f.familyNo}`,
              (f.registerBookNo || f.registerPageNo) && `Book ${f.registerBookNo ?? '–'} / Page ${f.registerPageNo ?? '–'}`,
              f.ward && `Ward ${f.ward.wardNo} · ${f.ward.name}`,
              f.headPerson && `Head: ${f.headPerson}`].filter(Boolean).join('   ·   ')}
            {f.nameMalayalam && <span style={{ fontFamily: MAL_FONT, marginLeft: 12 }}>{f.nameMalayalam}</span>}
          </>
        }
        actions={(
          <>
            <Button variant="outlined" startIcon={<BookOpen size={18} />} component={RouterLink}
              to={`/reports/aalmasthithi-book?family=${f.id}&name=${encodeURIComponent(f.name)}`}>Print Family Register</Button>
            {canEdit && <>
            {module && r && <IssueCertificateButton types={module.certificates} record={r} module="families" />}
            <Button variant="outlined" startIcon={<EditIcon />} component={RouterLink} to={`/m/families/${f.id}/edit?returnTo=${here}`}>Edit family</Button>
            <Button variant="contained" startIcon={<PersonAddIcon />} component={RouterLink}
              to={`/m/parishioners/new?familyId=${f.id}&familyIdTitle=${encodeURIComponent(f.name)}${f.phone ? `&phone=${encodeURIComponent(f.phone)}` : ''}&returnTo=${here}`}>Add member</Button>
            <DeleteRecordButton moduleKey="families" id={f.id} title={f.name} afterDelete="/families" />
            </>}
          </>
        )}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' }, mb: 3 }}>
        <Card>
          <CardContent>
            {module && r ? (
              <>
                {/* the important details; the rest open with Show more */}
                <FieldSections record={r} fields={module.fields.filter((x) => FAMILY_KEY_FIELDS.includes(x.key))
                  .sort((a, b) => FAMILY_KEY_FIELDS.indexOf(a.key) - FAMILY_KEY_FIELDS.indexOf(b.key)).map((x) => ({ ...x, section: null }))} />
                {more && <><Divider sx={{ my: 2 }} /><FieldSections fields={module.fields} record={r} skip={FAMILY_KEY_FIELDS} /></>}
                <Box sx={{ textAlign: 'center', mt: 1.5 }}>
                  <Button size="small" onClick={() => setMore((x) => !x)} endIcon={more ? <ChevronUp size={16} /> : <ChevronDown size={16} />}>
                    {more ? 'Show less' : 'Show more'}
                  </Button>
                </Box>
              </>
            ) : rec.error ? <ErrorBox error={rec.error} /> : <Loading />}
          </CardContent>
        </Card>
        <Stack spacing={3}>
          {canEdit && (
            <Card>
              <CardContent>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Family actions</Typography>
                <Stack spacing={1}>
                  <Button variant="outlined" onClick={() => setTransferOpen(true)}>Transfer family</Button>
                  {transferOpen && <TransferFamilyDialog family={f} open onClose={() => setTransferOpen(false)} />}
                  {(() => {
                    const list = tombs.data?.items ?? []
                    if (tombs.isLoading) return <Button variant="outlined" disabled>Family tomb</Button>
                    if (list.length === 0)
                      return <Button variant="outlined" component={RouterLink} to={`/m/tombs/new?fromFamily=${f.id}&returnTo=${here}`}>Family tomb</Button>
                    if (list.length === 1) {
                      const t = list[0]
                      return (
                        <Button variant="outlined" component={RouterLink} to={`/m/tombs/${t.id}`}>
                          Family tomb{t.tombNo ? ` · No. ${t.tombNo}` : ''}
                        </Button>
                      )
                    }
                    const nos = list.map((t) => t.tombNo).filter(Boolean).join(', ')
                    return (
                      <Button variant="outlined" component={RouterLink} to={`/m/tombs?familyId=${f.id}`}>
                        Family tombs ({tombs.data!.total}){nos ? ` · No. ${nos}` : ''}
                      </Button>
                    )
                  })()}
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Families are never deleted. To move a member to another family, open the member and choose the new family.
                </Typography>
              </CardContent>
            </Card>
          )}
        </Stack>
      </Box>

      <Typography variant="h6" sx={{ mb: 1 }}>Members ({current} current{f.members.length > current ? `, ${f.members.length - current} former` : ''})</Typography>
      <Card sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell><TableCell>Relation</TableCell><TableCell>Gender</TableCell>
              <TableCell>Date of birth</TableCell><TableCell>Age</TableCell><TableCell>Mobile</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {f.members.map((m) => (
              <TableRow key={m.id} className="row-link" onClick={() => nav(`/parishioners/${m.id}`)} title="Open this member"
                sx={{
                  // the highlight itself comes from the theme (class row-link); former members light up fully on hover
                  opacity: m.status === 'Active' ? 1 : 0.6, '&:hover': { opacity: 1 },
                  '&:hover .member-name': { color: 'primary.main' },
                }}>
                <TableCell>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <Link component={RouterLink} to={`/parishioners/${m.id}`} onClick={(e) => e.stopPropagation()} underline="none" color="inherit"
                      className="member-name" sx={{ fontWeight: 650, transition: 'color .12s ease' }}>{m.name}</Link>
                    {m.baptismalName && m.baptismalName !== m.name && <Typography variant="body2" color="text.secondary">({m.baptismalName})</Typography>}
                    {m.isFamilyHead && <Chip size="small" color="primary" variant="outlined" label="Head" />}
                    {m.needsAttention && <Chip size="small" color="error" label="UOR" />}
                    <StatusTag status={m.status} />
                  </Stack>
                </TableCell>
                <TableCell>{m.familyPosition}</TableCell>
                <TableCell>{genderLabel(m.gender)}</TableCell>
                <TableCell>{fmtDate(m.dateOfBirth)}</TableCell>
                <TableCell>{m.status === 'Deceased' ? '' : age(m.dateOfBirth)}</TableCell>
                <TableCell>{m.mobile}</TableCell>
              </TableRow>
            ))}
            {f.members.length === 0 && (
              <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 2 }}>No members recorded yet.</Typography></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}

