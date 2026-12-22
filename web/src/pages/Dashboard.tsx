import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, ButtonBase, Card, Link, Skeleton, Typography } from '@mui/material'
import {
  AlertTriangle, BarChart3, CalendarClock, ChevronRight, Droplets, Home, MapPinned, ScrollText, Users, type LucideIcon} from 'lucide-react'
import { api, qs } from '../api'
import { useAuth } from '../auth'
import { WISH_FONTS, useAppearance } from '../appearance'
import { CdmsBanner } from '../components/Identity'
import { CTA, CtaIcon, QuickRecordButton, bigButtonSx } from '../components/QuickRecord'
import { ErrorBox } from '../components/common'
import { IconBadge, Pill, SectionTitle, moduleIcon } from '../components/ui'
import { fmtDateLong, todayIso } from '../format'
import { gradient, type Accent } from '../theme'
import { canReprint } from './Certificates'

interface DashboardStats {
  families: number
  parishioners: number
  members: { adults: number; youth: number; children: number; unknownAge: number }
  wardFamilies: { id: string; wardNo: number; name: string; families: number }[]
  recentEntries: { module: string; moduleTitle: string; id: string; title: string | null; date: string }[]
  toReview: number
  reviewedIssues: number
  wards: number
  wardUnits: number
  certificates: number
  certificatesThisYear: number
  settingsComplete: boolean
  registers: { key: string; title: string; total: number }[]
  recentCertificates: { id: string; serialNo: number; typeKey: string; certificateType: string; name: string; issueDate: string | null; sourceId: string | null }[]
}

interface CalendarItem { kind: string; title: string; subtitle?: string | null; link?: string | null; years?: number | null }

const BAR_ACCENTS: Accent[] = ['blue', 'gold', 'teal', 'coral', 'purple']

/** Light, muted bar colours that belong together (each a soft same-direction gradient), instead of strong rainbow colours. */
const SOFT_BARS = [
  'linear-gradient(90deg, #b7cdf2, #8fb0e8)', 'linear-gradient(90deg, #b2dde8, #8cc7d9)', 'linear-gradient(90deg, #c3c9f3, #a2aaea)',
  'linear-gradient(90deg, #b6e1d2, #93cfba)', 'linear-gradient(90deg, #d2c8f0, #b9aae6)',
]
const SOFT_BARS_DARK = [
  'linear-gradient(90deg, #5d82c4, #7da0de)', 'linear-gradient(90deg, #4f9eb4, #70b9cd)', 'linear-gradient(90deg, #707fd0, #8f9de6)',
  'linear-gradient(90deg, #58a690, #78c0aa)', 'linear-gradient(90deg, #8978c8, #a595dc)',
]

export default function Dashboard() {
  const { isAdmin, canEdit } = useAuth()
  const { season, effective, wishFont } = useAppearance()
  const wf = WISH_FONTS.find((f) => f.key === wishFont) ?? WISH_FONTS[0]
  const { data, isLoading, error } = useQuery({ queryKey: ['stats'], queryFn: () => api.get<DashboardStats>('/stats') })
  if (error) return <ErrorBox error={error} />

  return (
    <>
      {/* Masthead: the application's identity, centred, with no card around it; the two big buttons sit in its top corners */}
      <Box sx={{ position: 'relative', mt: { xs: 0.5, md: 1 }, mb: { xs: 4, md: 5 } }}>
        <Box sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: { xs: 2.5, md: 0 },
          position: { xs: 'static', md: 'absolute' }, top: 0, left: 0, right: 0, zIndex: 2,
        }}>
          <QuickRecordButton />
          {canEdit && (
            <Button component={RouterLink} to="/issue" className="cta-wave" sx={{ ...bigButtonSx(CTA.issue), ml: 'auto' }}>
              <CtaIcon icon={ScrollText} />
              Issue Certificate
            </Button>
          )}
        </Box>
        <CdmsBanner />
        {season.greeting && (
          /* a soft glow behind the wish: a blurred halo in the season's colour (gold in dark mode) plus a gentle text glow */
          <Box sx={(t) => ({
            position: 'relative', mt: 3, textAlign: 'center',
            '&::before': {
              content: '""', position: 'absolute', left: '50%', top: '50%', width: 'min(640px, 92%)', height: 96, transform: 'translate(-50%, -50%)', zIndex: 0, pointerEvents: 'none',
              background: t.palette.mode === 'dark' ? 'radial-gradient(closest-side, rgba(243,201,122,0.34), rgba(243,201,122,0) 100%)' : `radial-gradient(closest-side, rgba(${effective.rgb}, 0.40), rgba(${effective.rgb}, 0) 100%)`,
              filter: 'blur(12px)',
            },
          })}>
            <Typography sx={{
              position: 'relative', zIndex: 1, fontFamily: wf.en, fontWeight: wf.weight, fontSize: { xs: wf.size * 0.7, md: wf.size * 0.8 }, lineHeight: 1.25,
              fontStyle: wf.key === 'classic' ? 'italic' : 'normal',
              color: (t) => t.palette.mode === 'dark' ? 'secondary.main' : `rgb(${effective.rgb})`,
              textShadow: (t) => t.palette.mode === 'dark' ? '0 0 16px rgba(243,201,122,0.65), 0 0 4px rgba(243,201,122,0.35)' : `0 0 18px rgba(${effective.rgb}, 0.5), 0 1px 0 rgba(255,255,255,0.8)`,
            }}>
              {season.greeting}{season.greetingMl && <Box component="span" sx={{ ml: 1.5, fontFamily: wf.ml, fontStyle: 'normal', fontSize: '0.78em', fontWeight: 400 }}>{season.greetingMl}</Box>}
            </Typography>
          </Box>
        )}
      </Box>

      {data && !data.settingsComplete && (
        <Alert severity="warning" sx={{ mb: 3 }} action={isAdmin && <Button component={RouterLink} to="/settings" color="inherit">Open settings</Button>}>
          The parish name and details are not set yet. They are printed on every certificate{isAdmin ? '' : ' — ask the vicar to fill them in'}.
        </Alert>
      )}

      {/* KPI row */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, mb: 3 }}>
        <Kpi loading={isLoading} to="/families" icon={Home} accent="gold" label="Total Families" value={data?.families}
          sub={data && `${data.wardFamilies.filter((w) => w.families > 0).length} wards with families`} />
        <Kpi loading={isLoading} to="/parishioners" icon={Users} accent="blue" label="Total Members" value={data?.parishioners}
          sub={data && `${data.members.adults.toLocaleString()} adults · ${data.members.youth.toLocaleString()} youth · ${data.members.children.toLocaleString()} children`} />
        <Kpi loading={isLoading} to="/m/wards" icon={MapPinned} accent="teal" label="Active Wards" value={data?.wards}
          sub={data && (data.wardUnits > 0 ? `${data.wardUnits} BCC units` : 'Ward units not set up yet')} />
        {isAdmin
          ? <Kpi loading={isLoading} to="/import" icon={AlertTriangle} accent="coral" label="Needs Attention" value={data?.toReview}
              sub={data && (data.toReview > 0 ? `Import findings to review${data.reviewedIssues > 0 ? ` · ${data.reviewedIssues.toLocaleString()} already reviewed` : ''}` : 'Nothing left to review')} />
          : <Kpi loading={isLoading} to="/certificates" icon={ScrollText} accent="coral" label="Certificates This Year" value={data?.certificatesThisYear}
              sub={data && `${data.certificates.toLocaleString()} issued in total`} />}
      </Box>

      {/* Bottom row */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1fr 1fr 1.2fr' } }}>
        <WardPopulation stats={data} loading={isLoading} />
        <QuickActions />
        <RecentEntries stats={data} loading={isLoading} />
      </Box>
    </>
  )
}


function Kpi({ icon, accent, label, value, sub, to, loading }: {
  icon: LucideIcon; accent: Accent; label: string; value?: number; sub?: string | false | undefined; to: string; loading: boolean
}) {
  const nav = useNavigate()
  return (
    <Card onClick={() => nav(to)} sx={{ p: 2.5, cursor: 'pointer', position: 'relative', overflow: 'hidden', '&:hover': { transform: 'translateY(-2px)' } }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>{label}</Typography>
          {loading ? <Skeleton width={90} height={52} /> : (
            <Typography sx={{ fontSize: 38, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.25 }}>{(value ?? 0).toLocaleString()}</Typography>
          )}
        </Box>
        <IconBadge icon={icon} accent={accent} size={48} />
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, minHeight: 18 }}>{loading ? <Skeleton width="80%" /> : sub}</Typography>
      {/* soft tinted glow in the corner */}
      <Box sx={{ position: 'absolute', right: -40, bottom: -50, width: 140, height: 140, borderRadius: '50%', background: gradient(accent), opacity: 0.12, filter: 'blur(30px)', pointerEvents: 'none' }} />
    </Card>
  )
}

function WardPopulation({ stats, loading }: { stats?: DashboardStats; loading: boolean }) {
  const wards = stats?.wardFamilies.slice(0, 8) ?? []
  const max = Math.max(1, ...wards.map((w) => w.families))
  return (
    <Card sx={{ p: 2.5 }}>
      <SectionTitle action={<IconBadge icon={BarChart3} accent="blue" size={32} />}>Ward Population &amp; Families</SectionTitle>
      <Typography variant="caption" color="text.secondary">Largest wards by number of families</Typography>
      <Box sx={{ mt: 2, display: 'grid', gap: 1.75 }}>
        {loading && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Skeleton key={i} height={34} />)}
        {wards.map((w, i) => (
          <ButtonBase key={w.id} component={RouterLink} to={`/families?ward=${w.id}`} sx={{ display: 'block', textAlign: 'left', borderRadius: '10px' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
              <Typography variant="body2" sx={{ fontWeight: 650 }}>Ward {w.wardNo} · {w.name}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>{w.families} families</Typography>
            </Box>
            {/* soft pastel bars from one harmonious range (blue, sky, periwinkle, mint, lavender): thin, flat, no glow */}
            <Box sx={(t) => ({ height: 7, borderRadius: 99, background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(60,70,110,0.07)', overflow: 'hidden' })}>
              <Box sx={(t) => ({
                height: '100%', width: `${(w.families / max) * 100}%`, borderRadius: 99, transition: 'width .6s ease',
                background: t.palette.mode === 'dark' ? SOFT_BARS_DARK[i % SOFT_BARS_DARK.length] : SOFT_BARS[i % SOFT_BARS.length],
              })} />
            </Box>
          </ButtonBase>
        ))}
      </Box>
      <Link component={RouterLink} to="/m/wards" underline="hover" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 2.5, fontWeight: 700, fontSize: 14 }}>
        View all wards <ChevronRight size={16} />
      </Link>
    </Card>
  )
}

const moduleAccent = (m: string): Accent => moduleIcon[m]?.[1] ?? 'blue'

function RecentEntries({ stats, loading }: { stats?: DashboardStats; loading: boolean }) {
  const nav = useNavigate()
  const rows = [
    ...(stats?.recentEntries ?? []).map((e) => ({
      key: `${e.module}-${e.id}`, title: e.title ?? '—', date: e.date, kind: e.moduleTitle.replace(/ register$/i, ''), accent: moduleAccent(e.module),
      icon: moduleIcon[e.module]?.[0] ?? Droplets, onClick: () => nav(`/m/${e.module}/${e.id}`), pill: 'Registered',
    })),
    ...(stats?.recentCertificates ?? []).slice(0, 3).map((c) => ({
      key: `c-${c.id}`, title: c.name, date: c.issueDate ?? '', kind: c.certificateType, accent: 'purple' as Accent, icon: ScrollText,
      onClick: () => canReprint(c) && window.open(`/certificates/${c.id}/print`, '_blank'), pill: 'Issued',
    })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)

  return (
    <Card sx={{ p: 2.5 }}>
      <SectionTitle action={<Link component={RouterLink} to="/certificates" underline="hover" sx={{ fontSize: 13, fontWeight: 700 }}>Certificates</Link>}>
        Recent Sacramental Registrations
      </SectionTitle>
      <Box sx={{ display: 'grid', gap: 0.5 }}>
        {loading && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={46} />)}
        {rows.map((r) => (
          <ButtonBase key={r.key} onClick={r.onClick} sx={(t) => ({
            display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: '14px', justifyContent: 'flex-start', textAlign: 'left',
            width: '100%', minWidth: 0, overflow: 'hidden',
            '&:hover': { background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)' },
          })}>
            <IconBadge icon={r.icon} accent={r.accent} size={36} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 650 }}>{r.title}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{r.kind} · {fmtDateLong(r.date)}</Typography>
            </Box>
            <Pill accent={r.pill === 'Issued' ? 'purple' : r.accent === 'coral' ? 'coral' : 'teal'}>{r.pill}</Pill>
          </ButtonBase>
        ))}
        {!loading && rows.length === 0 && <Typography color="text.secondary" variant="body2">No register entries yet.</Typography>}
      </Box>
    </Card>
  )
}

function QuickActions() {
  const nav = useNavigate()
  const { canEdit } = useAuth()
  const from = todayIso()
  const to = (() => { const d = new Date(); d.setDate(d.getDate() + 14); return d.toISOString().slice(0, 10) })()
  const cal = useQuery({
    queryKey: ['calendar', from, to],
    queryFn: () => api.get<{ days: { date: string; items: CalendarItem[] }[] }>(`/calendar${qs({ from, to })}`),
    retry: false,
  })
  // Upcoming: ward feasts and parish events first, then anniversaries/birthdays (birthdays are many — show those only when nothing else is coming).
  const upcoming = (cal.data?.days ?? []).flatMap((d) => d.items.map((it) => ({ ...it, date: d.date })))
  const events = upcoming.filter((u) => u.kind === 'event' || u.kind === 'feast')
  const shown = (events.length ? events : upcoming).slice(0, 4)

  const actions: { label: string; icon: LucideIcon; accent: Accent; to: string; edit?: boolean; important?: boolean }[] = [
    { label: 'New Family', icon: Home, accent: 'gold', to: '/m/families/new', edit: true },
    { label: 'Record Baptism', icon: Droplets, accent: 'blue', to: '/m/baptisms/new', edit: true },
    { label: 'Issue Certificate', icon: ScrollText, accent: 'purple', to: '/issue', edit: true, important: true },
    { label: 'Ward Lists & Reports', icon: MapPinned, accent: 'teal', to: '/reports/family-list' },
  ]
  return (
    <Card sx={{ p: 2.5 }}>
      <SectionTitle>Quick Actions</SectionTitle>
      <Box sx={{ display: 'grid', gap: 1 }}>
        {actions.filter((a) => !a.edit || canEdit).map((a) => (
          <ButtonBase key={a.label} className={a.important ? 'issue-glow-btn' : undefined} onClick={() => nav(a.to)} sx={(t) => ({
            display: 'flex', alignItems: 'center', gap: 1.5, px: 1.25, py: 1, borderRadius: 999, justifyContent: 'flex-start',
            background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
            border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.95)'}`,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)', transition: 'all .18s ease',
            '&:hover': { transform: 'translateX(3px)', background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.9)' },
            // The most important action: a slow, soft golden glow that draws the eye without distracting.
            ...(a.important ? { borderColor: 'rgba(224,170,60,0.75)', animation: 'issue-glow 2.8s ease-in-out infinite' } : {}),
          })}>
            <IconBadge icon={a.icon} accent={a.accent} size={30} />
            <Typography variant="body2" sx={{ fontWeight: 650, flex: 1, textAlign: 'left' }}>{a.label}</Typography>
            <ChevronRight size={16} style={{ opacity: 0.5 }} />
          </ButtonBase>
        ))}
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 3, mb: 1.25 }}>
        <Typography variant="h6" sx={{ fontSize: 17 }}>Upcoming</Typography>
        <Link component={RouterLink} to="/calendar" underline="hover" sx={{ fontSize: 13, fontWeight: 700 }}>Calendar</Link>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {cal.isLoading && <Skeleton width="100%" height={40} />}
        {!cal.isLoading && shown.length === 0 && <Typography variant="body2" color="text.secondary">Nothing in the next two weeks.</Typography>}
        {shown.map((u, i) => (
          <ButtonBase key={i} onClick={() => u.link && nav(u.link)} sx={(t) => ({
            display: 'flex', alignItems: 'center', gap: 1, pl: 0.75, pr: 1.5, py: 0.75, borderRadius: 999, maxWidth: '100%',
            background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.9)',
            border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
          })}>
            <IconBadge icon={CalendarClock} accent={BAR_ACCENTS[i % 5]} size={26} />
            <Box sx={{ minWidth: 0, textAlign: 'left' }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 650, fontSize: 13 }}>{u.title}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', lineHeight: 1.1 }}>
                {fmtDateLong(u.date)}{u.kind === 'feast' ? ' · ward feast' : u.kind !== 'event' ? ` · ${u.kind}` : ''}
              </Typography>
            </Box>
          </ButtonBase>
        ))}
      </Box>
    </Card>
  )
}

