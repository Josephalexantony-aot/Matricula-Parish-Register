import { Link as RouterLink, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Attachments } from '../components/attachments'
import { DeleteRecordButton } from '../components/deleteRecord'
import EditIcon from '@mui/icons-material/EditOutlined'
import AddIcon from '@mui/icons-material/Add'
import { Alert, Box, Breadcrumbs, Button, Card, CardContent, Chip, Divider, Link, List, ListItemButton, ListItemText, Stack, Typography } from '@mui/material'
import { useAuth } from '../auth'
import { api, type ParishionerDetail } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { IssueCertificateButton } from '../components/certificates'
import { age, fmtDate } from '../format'
import { useModule, type RecordData } from '../meta'
import { FieldSections, RegisterList, StatusTag, useLinkedRegisters } from './FamilyDetail'

const MAL_FONT = '"Nirmala UI", "Noto Sans Malayalam", "Segoe UI", sans-serif'

const NEW_ENTRIES: { module: string; label: string }[] = [
  { module: 'baptisms', label: 'Baptism' },
  { module: 'communions', label: 'Holy Communion' },
  { module: 'confirmations', label: 'Confirmation' },
  { module: 'betrothals', label: 'Betrothal' },
  { module: 'marriages', label: 'Marriage' },
  { module: 'deaths', label: 'Death' },
]

type Extra = Pick<ParishionerDetail, 'certificates' | 'religious'> & { person: Omit<ParishionerDetail, 'certificates' | 'religious'> }

export default function ParishionerDetailPage() {
  const { id } = useParams()
  const { canEdit } = useAuth()
  const { module } = useModule('parishioners')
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

  return (
    <>
      <Breadcrumbs sx={{ mb: 1 }}>
        <Link component={RouterLink} to="/families" underline="hover" color="inherit">Families</Link>
        {p.family && <Link component={RouterLink} to={`/families/${p.family.id}`} underline="hover" color="inherit">{p.family.name}</Link>}
        <Typography color="text.primary">{p.name}</Typography>
      </Breadcrumbs>
      <PageHeader
        title={
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{p.name}</span>
            {p.nameMalayalam && <span style={{ fontFamily: MAL_FONT, fontSize: '0.8em' }}>{p.nameMalayalam}</span>}
            {p.isFamilyHead && <Chip size="small" color="primary" variant="outlined" label="Head of family" />}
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
            {module && r && <IssueCertificateButton types={module.certificates} record={r} />}
            <Button variant="outlined" startIcon={<EditIcon />} component={RouterLink} to={`/m/parishioners/${p.id}/edit?returnTo=${here}`}>Edit</Button>
            <DeleteRecordButton moduleKey="parishioners" id={p.id} title={p.name} afterDelete={p.family ? `/families/${p.family.id}` : '/parishioners'} />
          </>
        )}
      />
      {!p.family && <Alert severity="warning" sx={{ mb: 2 }}>This person is not linked to any family (flagged during import). Edit the record and choose the family.</Alert>}

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' } }}>
        <Card>
          <CardContent>
            {module && r ? <FieldSections fields={module.fields} record={r} /> : rec.error ? <ErrorBox error={rec.error} /> : <Loading />}
          </CardContent>
        </Card>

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

          <Card>
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Certificates issued</Typography>
              {certificates.length === 0
                ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>None.</Typography>
                : (
                  <List dense disablePadding>
                    {certificates.map((c) => (
                      <ListItemButton key={c.id} component="a" href={`/certificates/${c.id}/print`} target="_blank">
                        <ListItemText primary={`${c.certificateType} · No. ${c.serialNo}`} secondary={fmtDate(c.issueDate)} />
                      </ListItemButton>
                    ))}
                  </List>
                )}
            </CardContent>
          </Card>
        </Stack>
      </Box>
      <Box sx={{ mt: 2.5 }}><Attachments module="parishioners" recordId={p.id} /></Box>
    </>
  )
}
