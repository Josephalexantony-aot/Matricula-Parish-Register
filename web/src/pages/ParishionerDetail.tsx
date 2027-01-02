import { DeleteCertificateButton } from '../components/DeleteCertificate'
import { useState } from 'react'
import { Link as RouterLink, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DeleteRecordButton } from '../components/deleteRecord'
import { DeleteMemberButton } from '../components/DeleteMember'
import EditIcon from '@mui/icons-material/EditOutlined'
import AddIcon from '@mui/icons-material/Add'
import { Alert, Box, Button, Card, CardContent, Chip, Divider, Link, List, ListItemButton, ListItemText, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { BadgeCheck, ChevronDown, ChevronUp, Cross, Droplets, Flame, Gem, HandHeart, Heart, HeartHandshake, Printer, UserCheck, UsersRound, Wheat, type LucideIcon } from 'lucide-react'
import { IconBadge } from '../components/ui'
import type { Accent } from '../theme'
import { useAuth } from '../auth'
import { api, type LinkedRegisterEntry, type ParishionerDetail } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { CertificatePreview } from '../components/CertificatePreview'
import { age, fmtDate } from '../format'
import { useMeta, useModule, type CertificateTypeRef, type ModuleDef, type RecordData } from '../meta'
import { FieldSections, RegisterList, StatusTag, useLinkedRegisters } from './FamilyDetail'


const NEW_ENTRIES: { module: string; label: string }[] = [
  { module: 'baptisms', label: 'Baptism' },
  { module: 'communions', label: 'Holy Communion' },
  { module: 'confirmations', label: 'Confirmation' },
  { module: 'betrothals', label: 'Betrothal' },
  { module: 'marriages', label: 'Marriage' },
  { module: 'deaths', label: 'Death' },
]

type Extra = Pick<ParishionerDetail, 'certificates' | 'religious'> & { person: Omit<ParishionerDetail, 'certificates' | 'religious'> }

/** Shown at once on the member page; the rest open with "Show more". */
const KEY_FIELDS = ['familyId', 'familyPosition', 'gender', 'dateOfBirth', 'baptismalName', 'fatherName', 'motherName', 'spouseName', 'baptismDate', 'mobile', 'phone', 'status']

/** The order certificates are listed in on the member page (the parish's order, Jan 2027); the Death Certificate always last. */
const CERT_ORDER = ['godparent', 'conduct', 'community', 'parishioner', 'preMarriage', 'baptism', 'confirmation', 'communion',
  'nocBetrothal', 'betrothal', 'nocMarriage', 'marriage', 'marriageConfirmed', 'marriageCivil', 'death']
const certRank = (k: string) => (k === 'death' ? 1_000 : CERT_ORDER.indexOf(k) < 0 ? 900 : CERT_ORDER.indexOf(k))

/** An icon (and its colour) for each certificate. */
const CERT_ICON: Record<string, [LucideIcon, Accent]> = {
  godparent: [HandHeart, 'teal'], conduct: [BadgeCheck, 'blue'], community: [UsersRound, 'gold'], parishioner: [UserCheck, 'teal'],
  preMarriage: [HeartHandshake, 'coral'], baptism: [Droplets, 'blue'], confirmation: [Flame, 'coral'], communion: [Wheat, 'gold'],
  nocBetrothal: [Gem, 'purple'], betrothal: [Gem, 'purple'], nocMarriage: [Gem, 'purple'],
  marriage: [Heart, 'coral'], marriageConfirmed: [Heart, 'coral'], marriageCivil: [Heart, 'coral'], death: [Cross, 'purple'],
}

/** Registers whose certificates can be issued to a person. */
const CERT_REGISTERS = ['baptisms', 'communions', 'confirmations', 'betrothals', 'marriages', 'deaths']

interface CertRow {
  key: string
  type: CertificateTypeRef
  module: string
  recordId: string | null
  party: string | null
  /** e.g. "Reg. 12/1998" when the person has several entries in one register */
  note: string | null
  /** why it cannot be issued (no register entry) */
  missing: string | null
  /** no register entry yet: Issue opens a new entry pre-filled from the member, with this certificate shown */
  newEntry?: string
}

/** Every certificate that can be issued to this person: the member certificates, and those of the registers they have an entry in. */
function certificateRows(modules: ModuleDef[], personId: string, entries: LinkedRegisterEntry[], female: boolean): CertRow[] {
  const rows: CertRow[] = []
  const member = modules.find((m) => m.key === 'parishioners')
  for (const t of member?.certificates ?? [])
    rows.push({ key: `parishioners-${t.key}`, type: t, module: 'parishioners', recordId: personId, party: null, note: null, missing: null })
  for (const key of CERT_REGISTERS) {
    const m = modules.find((x) => x.key === key)
    if (!m || m.certificates.length === 0) continue
    const mine = entries.filter((e) => e.module === key)
    for (const t of m.certificates) {
      for (const e of mine) {
        // Two-party registers (betrothal, marriage): the certificate is for the groom or the bride, whichever this member is.
        const party = t.parties ? (e.role?.toLowerCase().startsWith('bride') ? 'Bride' : 'Groom') : null
        // several entries in one register (usually duplicates): tell them apart by their date and position
        const note = mine.length > 1 ? `Entry ${mine.indexOf(e) + 1} of ${mine.length} · ${e.title}${e.date ? ` · ${fmtDate(e.date)}` : ''}` : null
        rows.push({ key: `${key}-${t.key}-${e.id}`, type: t, module: key, recordId: e.id, party, note, missing: null })
      }
    }
  }
  // The NOC for betrothal (Form A) is always offered, like the godparent certificate: without a betrothal entry yet, Issue
  // opens a new one-sided entry filled in from the member, with the NOC shown, to check, save and issue.
  const noc = modules.find((x) => x.key === 'betrothals')?.certificates.find((t) => t.key === 'nocBetrothal')
  if (noc && !entries.some((e) => e.module === 'betrothals')) {
    const party = female ? 'Bride' : 'Groom'
    rows.push({ key: 'betrothals-nocBetrothal-new', type: noc, module: 'betrothals', recordId: null, party, note: 'No betrothal entry yet: Issue starts one from this member.', missing: null,
      newEntry: `/m/betrothals/new?fromParishioner=${personId}&cert=nocBetrothal&party=${party}&returnTo=${encodeURIComponent(`/parishioners/${personId}`)}` })
  }
  // the parish's order; a register's several entries keep their order
  return rows.map((r, i) => ({ r, i })).sort((a, b) => certRank(a.r.type.key) - certRank(b.r.type.key) || a.i - b.i).map((x) => x.r)
}

export default function ParishionerDetailPage() {
  const { id } = useParams()
  const { canEdit } = useAuth()
  const { module } = useModule('parishioners')
  const meta = useMeta()
  const [more, setMore] = useState(false)
  const [cert, setCert] = useState<CertRow | null>(null)
  const extra = useQuery({ queryKey: ['parishioner', id], queryFn: () => api.get<Extra>(`/parishioners/${id}`) })
  const rec = useQuery({ queryKey: ['m', 'parishioners', id], queryFn: () => api.get<RecordData>(`/m/parishioners/${id}`) })
  const registers = useLinkedRegisters(`/parishioners/${id}/registers`)
  if (extra.isLoading || rec.isLoading) return <Loading />
  if (extra.error || !extra.data) return <ErrorBox error={extra.error} />

  const p = extra.data.person
  const { certificates, religious } = extra.data
  const r = rec.data
  const years = age(p.dateOfBirth)
  const here = encodeURIComponent(`/parishioners/${p.id}`)
  // Without the shared registers endpoint, fall back to the baptism records known here.
  const entries = registers.data ?? p.baptismRecords.map((b) => ({
    module: 'baptisms', moduleTitle: 'Baptism register', id: b.id, title: b.registrationNo ? `Reg. ${b.registrationNo}` : b.baptismName, date: b.dateOfBaptism, role: null,
  }))
  const baptismCount = entries.filter((e) => e.module === 'baptisms').length
  const keyFields = (module?.fields ?? []).filter((f) => KEY_FIELDS.includes(f.key))
    .sort((a, b) => KEY_FIELDS.indexOf(a.key) - KEY_FIELDS.indexOf(b.key)).map((f) => ({ ...f, section: null }))
  const certRows = certificateRows(meta.data?.modules ?? [], p.id, entries, p.gender === 'F')
  // the same person more than once in one register (as the same party): most likely duplicates to clear up
  const dupGroups = Object.values(entries.reduce<Record<string, LinkedRegisterEntry[]>>((acc, e) => {
    if (e.module === 'tombs' || e.module === 'transfers') return acc
    const k = `${e.module}|${e.role ?? ''}`; (acc[k] ??= []).push(e); return acc
  }, {})).filter((g) => g.length > 1)
  const issued = (row: CertRow) => certificates.filter((c) => c.typeKey === row.type.key && (row.recordId === null || c.sourceId === row.recordId)
    && (!row.party || !c.party || c.party === row.party))

  return (
    <>
      <PageHeader
        title={
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{p.name}</span>
            {p.isFamilyHead && <Chip size="small" color="primary" variant="outlined" label="Head of family" />}
            {/* a priest, sister or brother from this parish: gold badge with a softly glowing cross */}
            {religious.length > 0 && (
              <Chip size="small" className="religious-badge"
                icon={<Cross size={15} strokeWidth={2.6} className="glow-cross" />}
                label={religious[0].category ? `Religious member · ${religious[0].category}` : 'Religious member'}
                sx={(t) => ({
                  fontWeight: 700, color: t.palette.mode === 'dark' ? '#f6d48a' : '#8a5a00',
                  background: t.palette.mode === 'dark' ? 'rgba(246,197,107,0.14)' : 'linear-gradient(135deg, #fff6df, #fde7b0)',
                  border: '1px solid rgba(217,150,43,0.55)', '& .MuiChip-icon': { color: '#d9962b', ml: '6px' },
                })} />
            )}
            {p.needsAttention && <Chip size="small" color="error" label="UOR" />}
            <StatusTag status={p.status} />
          </Stack>
        }
        subtitle={[
          p.baptismalName && p.baptismalName !== p.name && `Baptismal name: ${p.baptismalName}`,
          p.familyPosition,
          p.family && `${p.family.name} family`,
          p.family?.ward,
          p.dateOfBirth && `Born ${fmtDate(p.dateOfBirth)}${years !== null && p.status !== 'Deceased' ? ` (age ${years})` : ''}`,
        ].filter(Boolean).join('   ·   ')}
        actions={canEdit && (
          <>
            <Button variant="outlined" startIcon={<EditIcon />} component={RouterLink} to={`/m/parishioners/${p.id}/edit?returnTo=${here}`}>Edit</Button>
            <DeleteMemberButton id={p.id} name={p.name} afterDelete={p.family ? `/families/${p.family.id}` : '/parishioners'} />
          </>
        )}
      />
      {!p.family && <Alert severity="warning" sx={{ mb: 2 }}>This person is not linked to any family (flagged during import). Edit the record and choose the family.</Alert>}

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' } }}>
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          {/* the important details; the rest open with Show more */}
          <Card>
            <CardContent>
              {module && r ? (
                <>
                  <FieldSections fields={keyFields} record={r} />
                  {more && <><Divider sx={{ my: 2 }} /><FieldSections fields={module.fields} record={r} skip={KEY_FIELDS} /></>}
                  <Box sx={{ textAlign: 'center', mt: 1.5 }}>
                    <Button size="small" onClick={() => setMore((x) => !x)} endIcon={more ? <ChevronUp size={16} /> : <ChevronDown size={16} />}>
                      {more ? 'Show less' : 'Show more'}
                    </Button>
                  </Box>
                </>
              ) : rec.error ? <ErrorBox error={rec.error} /> : <Loading />}
            </CardContent>
          </Card>

          {/* every certificate that can be issued to this person */}
          <Card sx={{ overflowX: 'auto' }}>
            <CardContent sx={{ pb: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Certificates</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Issue opens the certificate as it will print; you can correct its details first. Register certificates (baptism, marriage…) appear here
                once the member has an entry in that register — add one under <i>Sacraments &amp; registers</i>.
              </Typography>
            </CardContent>
            {dupGroups.map((g) => (
              <Alert key={`${g[0].module}-${g[0].role}`} severity="warning" sx={{ mx: 2, mb: 1.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {g.length} entries in the {g[0].moduleTitle}{g[0].role ? ` (as ${g[0].role})` : ''}: probably the same record entered more than once
                </Typography>
                <Typography variant="caption" sx={{ display: 'block', mb: 0.5 }}>
                  Open each to compare, keep the correct one and delete the others. An entry a certificate was issued from cannot be deleted.
                </Typography>
                {g.map((e, i) => (
                  <Box key={e.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 30 }}>
                    <Link component={RouterLink} to={`/m/${e.module}/${e.id}?returnTo=${here}`} underline="hover" sx={{ flex: 1, minWidth: 0 }}>
                      Entry {i + 1}: {e.title}{e.date ? ` · ${fmtDate(e.date)}` : ' · no date'}
                    </Link>
                    <DeleteRecordButton small moduleKey={e.module} id={e.id} title={`${e.moduleTitle}: ${e.title} (entry ${i + 1})`} />
                  </Box>
                ))}
              </Alert>
            ))}
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Certificate</TableCell><TableCell>Issued</TableCell><TableCell align="right">Certificate</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {certRows.map((row) => {
                  const done = issued(row)
                  return (
                    <TableRow key={row.key} sx={{ opacity: row.missing ? 0.55 : 1 }}>
                      <TableCell>
                        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                          {CERT_ICON[row.type.key] && <IconBadge icon={CERT_ICON[row.type.key][0]} accent={CERT_ICON[row.type.key][1]} size={30} />}
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.type.name}{row.party ? ` (${row.party})` : ''}</Typography>
                            {(row.note || row.missing) && <Typography variant="caption" color="text.secondary">{row.missing ?? row.note}</Typography>}
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {done.length === 0
                          ? <Typography variant="body2" color="text.secondary">—</Typography>
                          : <Link href={`/certificates/${done[0].id}/print`} target="_blank" underline="hover" color="inherit" title={`No. ${done[0].serialNo} — open to reprint`}>
                              {fmtDate(done[0].issueDate)}{(done[0].revision ?? 1) > 1 ? ` · rev. ${done[0].revision}` : ''}
                            </Link>}
                        {done.length > 0 && <DeleteCertificateButton id={done[0].id} label={`${row.type.name} No. ${done[0].serialNo}`} />}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {!row.missing && row.recordId && (
                          canEdit && <Button size="small" variant="contained" startIcon={<Printer size={15} />} onClick={() => setCert(row)}>Issue</Button>
                        )}
                        {row.newEntry && canEdit && (
                          <Button size="small" variant="contained" startIcon={<Printer size={15} />} component={RouterLink} to={row.newEntry}>Issue</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        </Stack>

        <Stack spacing={3}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Sacraments & registers</Typography>
              {registers.isLoading ? <Loading /> : <RegisterList entries={entries} empty="No register entries are linked to this person." />}
              {baptismCount > 1 && <Alert severity="warning" sx={{ mt: 1 }}>This person has more than one baptism record. Check which one is correct.</Alert>}
              {canEdit && (
                <>
                  <Divider sx={{ my: 1.5 }} />
                  <Typography variant="caption" color="text.secondary">New register entry for this person</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                    {NEW_ENTRIES.map((e) => (
                      <Button key={e.module} size="small" variant="outlined" startIcon={<AddIcon />} component={RouterLink}
                        to={`/m/${e.module}/new?fromParishioner=${p.id}&returnTo=${here}`}>{e.label}</Button>
                    ))}
                  </Box>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Religious life</Typography>
              {religious.length === 0
                ? <Typography variant="body2" color="text.secondary">Not recorded as a priest or religious.</Typography>
                : (
                  <List dense disablePadding>
                    {religious.map((m) => (
                      <ListItemButton key={m.id} component={RouterLink} to={`/m/religiousMembers/${m.id}`}>
                        <ListItemText primary={[m.name, m.category].filter(Boolean).join(' · ')}
                          secondary={[m.congregation, m.ordinationDate && `Ordained ${fmtDate(m.ordinationDate)}`, m.professionDate && `Professed ${fmtDate(m.professionDate)}`].filter(Boolean).join(' · ') || undefined} />
                      </ListItemButton>
                    ))}
                  </List>
                )}
              {canEdit && religious.length === 0 && (
                <Button size="small" sx={{ mt: 1 }} startIcon={<AddIcon />} component={RouterLink}
                  to={`/m/religiousMembers/new?parishionerId=${p.id}&parishionerIdTitle=${encodeURIComponent(p.name)}&name=${encodeURIComponent(p.name)}${p.mobile ? `&phone=${encodeURIComponent(p.mobile)}` : ''}&returnTo=${here}`}>
                  New entry as religious member
                </Button>
              )}
            </CardContent>
          </Card>
        </Stack>
      </Box>
      {cert && cert.recordId && (
        <CertificatePreview type={cert.type} module={cert.module} recordId={cert.recordId} party={cert.party} onClose={() => setCert(null)} />
      )}
    </>
  )
}
