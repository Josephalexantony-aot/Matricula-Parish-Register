import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Box, Breadcrumbs, Button, ButtonBase, Card, CardContent, Chip, Link, Stack, Tooltip, Typography } from '@mui/material'
import EditIcon from '@mui/icons-material/EditOutlined'
import { Cake, Church, Heart, Home, Houses, Printer, Ruler, Users } from 'lucide-react'
import { api } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { SectionTitle } from '../components/ui'
import { DeleteRecordButton } from '../components/deleteRecord'
import { fmtDate } from '../format'
import { Tile } from './Reports'

interface Count { label: string; count: number }
interface WardSummary {
  ward: { id: string; wardNo: number; name: string }
  families: {
    total: number; apl: number; bpl: number; noCategory: number; withoutHead: number; averageSize: number
    largest: { id: string; name: string; familyNo: number | null; headPerson: string | null; members: number }[]
  }
  members: { current: number; deceased: number; movedOut: number; male: number; female: number; genderUnknown: number; married: number; divorced: number }
  ageGroups: Count[]
  sacraments: { label: string; count: number; of: number }[]
  events: { year: number; baptisms: number; marriages: number; deaths: number }[]
  religious: { id: string; name: string; category: string | null; congregation: string | null }[]
  occupations: Count[]
  education: Count[]
  upcoming: { date: string; kind: 'birthday' | 'wedding'; id: string; name: string; house: string | null; years: number }[]
}

// Two categorical colours (validated for colour-blind separation on light and dark surfaces); labels carry the identity too.
const MALE = '#3b6ef5', FEMALE = '#e85a7a'

/**
 * One ward at a glance (opened by clicking a ward in the list): families and members, men and women, age groups,
 * sacraments recorded, ration-card category, the largest families, this and last year's baptisms / marriages / deaths,
 * occupations and education, religious vocations, and the birthdays and anniversaries of the coming month.
 */
export default function WardDashboard({ id }: { id: string }) {
  const nav = useNavigate()
  const q = useQuery({ queryKey: ['ward-dashboard', id], queryFn: () => api.get<WardSummary>(`/wards/${id}/dashboard`) })
  if (q.isLoading) return <Loading />
  if (q.error || !q.data) return <ErrorBox error={q.error} />
  const d = q.data
  const title = `Ward ${d.ward.wardNo} · ${d.ward.name}`
  const fam = (fid: string) => nav(`/families/${fid}`)

  return (
    <>
      <Breadcrumbs sx={{ mb: 1 }}>
        <Link component={RouterLink} to="/m/wards" underline="hover" color="inherit">Wards</Link>
        <Typography color="text.primary">{title}</Typography>
      </Breadcrumbs>
      <PageHeader title={title} subtitle={`${d.families.total} families · ${d.members.current} members`} actions={
        <>
          <Button variant="contained" startIcon={<Home size={17} />} component={RouterLink} to={`/families?ward=${id}`}>Families</Button>
          <Button variant="outlined" startIcon={<Printer size={17} />} component={RouterLink} to={`/reports/family-list?ward=${id}&from=ward`}>Print family list</Button>
          <Button variant="outlined" startIcon={<EditIcon />} component={RouterLink} to={`/m/wards/${id}/edit`}>Edit</Button>
          <DeleteRecordButton moduleKey="wards" id={id} title={title} afterDelete="/m/wards" />
        </>
      } />

      {/* headline numbers */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, mb: 3 }}>
        <Tile label="Families" value={d.families.total} icon={Houses} accent="gold" onClick={() => nav(`/families?ward=${id}`)}
          warn={d.families.withoutHead ? `${d.families.withoutHead} without a head of family` : null} />
        <Tile label="Members" value={d.members.current} icon={Users} accent="blue"
          note={[d.members.deceased && `${d.members.deceased} deceased`, d.members.movedOut && `${d.members.movedOut} moved out`].filter(Boolean).join(' · ') || null} />
        <Tile label="Married members" value={d.members.married} icon={Heart} accent="coral"
          note={d.members.divorced ? `${d.members.divorced} divorced` : null} share={d.members.current ? d.members.married / d.members.current : 0} />
        <Box sx={(t) => tileBox(t.palette.mode)}>
          <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>Average family</Typography>
              <Typography sx={{ fontSize: 36, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.15, mt: 0.25 }}>{d.families.averageSize}</Typography>
            </Box>
            <Box sx={{ color: 'text.secondary', opacity: 0.6 }}><Ruler size={36} /></Box>
          </Stack>
          <Typography variant="caption" color="text.secondary">members per family</Typography>
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 2 }}>
        {/* men and women */}
        <Panel title="Men and women">
          <GenderBar male={d.members.male} female={d.members.female} unknown={d.members.genderUnknown} />
        </Panel>
        {/* ration-card category */}
        <Panel title="Ration card category">
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Stat label="APL" value={d.families.apl} />
            <Stat label="BPL" value={d.families.bpl} />
            <Stat label="Not recorded" value={d.families.noCategory} muted />
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Families, as entered on each family's form.</Typography>
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 2 }}>
        <Panel title="Age groups" note="Current members">
          <Bars rows={d.ageGroups} total={d.members.current} mutedLast />
        </Panel>
        <Panel title="Sacraments recorded" note="Of those each applies to: Holy Communion from 10, confirmation from 14, marriage date of married members">
          <Stack spacing={1.25}>
            {d.sacraments.map((s) => <Progress key={s.label} label={s.label} count={s.count} of={s.of} />)}
          </Stack>
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 2 }}>
        <Panel title="This year and last" note="Members of this ward">
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', '& td, & th': { py: 0.75, borderBottom: 1, borderColor: 'divider', fontSize: 14 } }}>
            <thead><tr><Box component="th" sx={{ textAlign: 'left', color: 'text.secondary', fontWeight: 600 }} />{d.events.map((e) => <Box component="th" key={e.year} sx={{ textAlign: 'right', color: 'text.secondary', fontWeight: 600 }}>{e.year}</Box>)}</tr></thead>
            <tbody>
              {(['baptisms', 'marriages', 'deaths'] as const).map((k) => (
                <tr key={k}>
                  <Box component="td" sx={{ textTransform: 'capitalize' }}>{k}</Box>
                  {d.events.map((e) => <Box component="td" key={e.year} sx={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{e[k]}</Box>)}
                </tr>
              ))}
            </tbody>
          </Box>
        </Panel>
        <Panel title="Largest families" note="Current members">
          <Stack spacing={0.5}>
            {d.families.largest.map((f) => (
              <ButtonBase key={f.id} onClick={() => fam(f.id)} sx={{ justifyContent: 'space-between', px: 1, py: 0.75, borderRadius: '10px', '&:hover': { bgcolor: 'rgba(var(--accent-rgb),0.08)' } }}>
                <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 650 }} noWrap>{f.name}{f.familyNo ? <Typography component="span" variant="caption" color="text.secondary"> · No. {f.familyNo}</Typography> : null}</Typography>
                  {f.headPerson && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{f.headPerson}</Typography>}
                </Box>
                <Chip size="small" label={`${f.members} members`} />
              </ButtonBase>
            ))}
            {d.families.largest.length === 0 && <Typography variant="body2" color="text.secondary">No families in this ward yet.</Typography>}
          </Stack>
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 2 }}>
        <Panel title="Occupations" note="Most common, current members">
          {d.occupations.length ? <Bars rows={d.occupations} total={d.members.current} /> : <Empty />}
        </Panel>
        <Panel title="Education" note="Most common, current members">
          {d.education.length ? <Bars rows={d.education} total={d.members.current} /> : <Empty />}
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' }, mb: 2 }}>
        <Panel title="Coming month" note="Birthdays and wedding anniversaries in the next 30 days">
          {d.upcoming.length === 0 ? <Empty text="None in the next 30 days." /> : (
            <Box sx={{ display: 'grid', gap: 0.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              {d.upcoming.map((u, i) => (
                <ButtonBase key={i} onClick={() => nav(`/parishioners/${u.id}`)} sx={{ justifyContent: 'flex-start', gap: 1.25, px: 1, py: 0.75, borderRadius: '10px', textAlign: 'left', '&:hover': { bgcolor: 'rgba(var(--accent-rgb),0.08)' } }}>
                  <Box sx={{ color: u.kind === 'birthday' ? '#e07a1f' : '#1f9d55', display: 'flex' }}>{u.kind === 'birthday' ? <Cake size={18} /> : <Heart size={18} />}</Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 650 }} noWrap>{u.name}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                      {fmtDate(u.date)} · {u.kind === 'birthday' ? `${u.years}th birthday` : `${u.years}th wedding anniversary`}{u.house ? ` · ${u.house}` : ''}
                    </Typography>
                  </Box>
                </ButtonBase>
              ))}
            </Box>
          )}
        </Panel>
        <Panel title="Religious vocations" note="Priests, sisters and brothers from this ward">
          {d.religious.length === 0 ? <Empty text="None recorded." /> : (
            <Stack spacing={0.75}>
              {d.religious.map((r) => (
                <ButtonBase key={r.id} onClick={() => nav(`/m/religiousMembers/${r.id}`)} sx={{ justifyContent: 'flex-start', gap: 1, px: 1, py: 0.5, borderRadius: '10px', textAlign: 'left', '&:hover': { bgcolor: 'rgba(var(--accent-rgb),0.08)' } }}>
                  <Box sx={{ color: '#b8892d', display: 'flex' }}><Church size={17} /></Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 650 }} noWrap>{r.name}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{[r.category, r.congregation].filter(Boolean).join(' · ')}</Typography>
                  </Box>
                </ButtonBase>
              ))}
            </Stack>
          )}
        </Panel>
      </Box>
    </>
  )
}

// ------------------------------------------------------------------------------------------------ pieces

const tileBox = (mode: 'light' | 'dark') => ({
  borderRadius: '20px', p: 2,
  background: mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
  border: `1px solid ${mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 10px 26px -18px rgba(30,25,60,0.45)', backdropFilter: 'blur(14px)',
})

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent>
        <SectionTitle>{title}</SectionTitle>
        {note && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: -0.5, mb: 1.5 }}>{note}</Typography>}
        {!note && <Box sx={{ mb: 1 }} />}
        {children}
      </CardContent>
    </Card>
  )
}

function Empty({ text = 'Nothing recorded yet.' }: { text?: string }) {
  return <Typography variant="body2" color="text.secondary">{text}</Typography>
}

function Stat({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <Box sx={{ flex: '1 1 90px', px: 1.5, py: 1, borderRadius: '12px', border: 1, borderColor: 'divider', opacity: muted ? 0.75 : 1 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>{label}</Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 800, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    </Box>
  )
}

/** Men and women as one split bar, each part labelled with its count and share (identity never by colour alone). */
function GenderBar({ male, female, unknown }: { male: number; female: number; unknown: number }) {
  const total = male + female + unknown
  if (total === 0) return <Empty />
  const pct = (n: number) => Math.round((n / total) * 100)
  const parts = [
    { label: 'Men', n: male, color: MALE },
    { label: 'Women', n: female, color: FEMALE },
    ...(unknown ? [{ label: 'Not recorded', n: unknown, color: 'rgba(130,135,155,0.45)' }] : []),
  ].filter((p) => p.n > 0)
  return (
    <>
      <Box sx={{ display: 'flex', gap: '2px', height: 22, borderRadius: '6px', overflow: 'hidden' }}>
        {parts.map((p) => (
          <Tooltip key={p.label} title={`${p.label}: ${p.n} (${pct(p.n)}%)`}>
            <Box sx={{ flex: p.n, bgcolor: p.color, minWidth: 4 }} />
          </Tooltip>
        ))}
      </Box>
      <Stack direction="row" spacing={2.5} useFlexGap sx={{ mt: 1.25, flexWrap: 'wrap' }}>
        {parts.map((p) => (
          <Stack key={p.label} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: p.color }} />
            <Typography variant="body2"><b>{p.n}</b> {p.label} <Typography component="span" variant="caption" color="text.secondary">({pct(p.n)}%)</Typography></Typography>
          </Stack>
        ))}
      </Stack>
    </>
  )
}

/** Horizontal bars in one hue (magnitude): label, bar, count. */
function Bars({ rows, total, mutedLast }: { rows: Count[]; total: number; mutedLast?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <Stack spacing={1}>
      {rows.map((r, i) => {
        const muted = mutedLast && i === rows.length - 1
        return (
          <Tooltip key={r.label} title={`${r.label}: ${r.count}${total ? ` (${Math.round((r.count / total) * 100)}% of members)` : ''}`} placement="top-start">
            <Box sx={{ display: 'grid', gridTemplateColumns: '150px 1fr 40px', alignItems: 'center', gap: 1.25 }}>
              <Typography variant="body2" noWrap sx={{ color: muted ? 'text.secondary' : 'text.primary' }}>{r.label}</Typography>
              <Box sx={{ height: 12, borderRadius: '4px', bgcolor: 'rgba(120,120,150,0.12)' }}>
                <Box sx={{ height: '100%', width: `${Math.max(r.count ? 2 : 0, (r.count / max) * 100)}%`, borderRadius: '4px', bgcolor: muted ? 'rgba(130,135,155,0.45)' : 'rgb(var(--accent-rgb))' }} />
              </Box>
              <Typography variant="body2" sx={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{r.count}</Typography>
            </Box>
          </Tooltip>
        )
      })}
    </Stack>
  )
}

/** "72 of 84 · 86%" with a progress bar (share of those it applies to). */
function Progress({ label, count, of }: { label: string; count: number; of: number }) {
  const pct = of ? Math.round((count / of) * 100) : 0
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.4 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{label}</Typography>
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}><b>{count}</b> of {of} · {pct}%</Typography>
      </Stack>
      <Box sx={{ height: 10, borderRadius: '4px', bgcolor: 'rgba(120,120,150,0.12)' }}>
        <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: '4px', bgcolor: 'rgb(var(--accent-rgb))' }} />
      </Box>
    </Box>
  )
}
