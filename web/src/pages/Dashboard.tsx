import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, ButtonBase, Card, Link, Skeleton, Stack, Typography } from '@mui/material'
import {
  AlertTriangle, BarChart3, CalendarClock, ChevronRight, Droplets, Home, MapPinned, ScrollText, Users, type LucideIcon, MapPin, Landmark, UserRound, Phone } from 'lucide-react'
import { api, qs, type Settings } from '../api'
import { useAuth } from '../auth'
import { WISH_FONTS, useAppearance } from '../appearance'
import { CdmsIdentity } from '../components/Identity'
import { ErrorBox } from '../components/common'
import { IconBadge, Pill, SectionTitle, moduleIcon } from '../components/ui'
import { fmtDateLong, todayIso } from '../format'
import { SERIF, gradient, type Accent } from '../theme'
import { canReprint } from './Certificates'

interface DashboardStats {
  families: number
  parishioners: number
  members: { adults: number; youth: number; children: number; unknownAge: number }
  wardFamilies: { id: string; wardNo: number; name: string; families: number }[]
  recentEntries: { module: string; moduleTitle: string; id: string; title: string | null; date: string }[]
  toReview: number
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

export default function Dashboard() {
  const { isAdmin } = useAuth()
  const { season, effective, wishFont } = useAppearance()
  const wf = WISH_FONTS.find((f) => f.key === wishFont) ?? WISH_FONTS[0]
  const { data, isLoading, error } = useQuery({ queryKey: ['stats'], queryFn: () => api.get<DashboardStats>('/stats') })
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const parishPlace = [settings.data?.parishName && settings.data.parishName !== settings.data.churchName ? settings.data.parishName : null, settings.data?.place].filter((x, i, a) => x && a.indexOf(x) === i).join(' · ')
  if (error) return <ErrorBox error={error} />

  return (
    <>
      {/* Identity: the application name first, then the parish it is running for */}
      <Card sx={{
        mb: 3, p: { xs: 2.5, md: 3.5 }, pt: { xs: 3, md: 4 }, display: 'grid', gap: { xs: 3, lg: 4.5 }, gridTemplateColumns: { xs: '1fr', lg: '1.25fr 1fr' }, alignItems: 'center',
        position: 'relative', overflow: 'hidden',
        '&::before': { content: '""', position: 'absolute', left: 0, right: 0, top: 0, height: 5, background: 'linear-gradient(90deg, #0b63d6, #55b4ff 55%, #f0792f)' },
      }}>
        <CdmsIdentity size="hero" />
        <Box sx={{ borderLeft: { lg: '1px solid' }, borderTop: { xs: '1px solid', lg: 'none' }, borderColor: 'divider', pl: { lg: 4.5 }, pt: { xs: 2.5, lg: 0 } }}>
          <Typography component="div" sx={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.2em', color: 'text.secondary' }}>PARISH</Typography>
          <Typography sx={{ fontFamily: SERIF, fontWeight: 700, fontSize: { xs: 30, md: 34 }, lineHeight: 1.08, mt: 0.25 }}>
            {settings.data?.churchName || settings.data?.parishName || 'Parish details not set'}
          </Typography>
          <Stack spacing={1} sx={{ mt: 2 }}>
            {parishPlace && <InfoRow icon={MapPin} text={parishPlace} />}
            {(settings.data?.forane || settings.data?.diocese) && (
              <InfoRow icon={Landmark} text={[settings.data?.forane && `${settings.data.forane} Forane`, settings.data?.diocese && (/^diocese/i.test(settings.data.diocese) ? settings.data.diocese : `Diocese of ${settings.data.diocese}`)].filter(Boolean).join(' · ')} />
            )}
            {settings.data?.vicarName && <InfoRow icon={UserRound} text={`Vicar: ${settings.data.vicarName}`} />}
            {settings.data?.phone && <InfoRow icon={Phone} text={settings.data.phone} />}
          </Stack>
          {season.greeting && (
            <Typography sx={{
              mt: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'divider',
              fontFamily: wf.en, fontWeight: wf.weight, fontSize: { xs: wf.size * 0.7, md: wf.size * 0.72 }, lineHeight: 1.25,
              fontStyle: wf.key === 'classic' ? 'italic' : 'normal', textShadow: '0 1px 0 rgba(255,255,255,0.5)',
              color: (t) => t.palette.mode === 'dark' ? 'secondary.main' : `rgb(${effective.rgb})`,
            }}>
              {season.greeting}{season.greetingMl && <Box component="span" sx={{ ml: 1.5, fontFamily: wf.ml, fontStyle: 'normal', fontSize: '0.78em', fontWeight: 400 }}>{season.greetingMl}</Box>}
            </Typography>
          )}
        </Box>
      </Card>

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
              sub={data && (data.toReview > 0 ? 'Records flagged at import — review' : 'Nothing to review')} />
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
            <Box sx={(t) => ({ height: 10, borderRadius: 99, background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(60,50,110,0.07)', overflow: 'hidden' })}>
              <Box sx={{
                height: '100%', width: `${(w.families / max) * 100}%`, borderRadius: 99, background: gradient(BAR_ACCENTS[i % 5], 90),
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55), 0 0 12px -2px rgba(120,120,255,0.35)', transition: 'width .6s ease',
              }} />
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

/** One line of the parish profile: a small tinted icon and the text. */
function InfoRow({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
      <Box sx={(t) => ({ width: 28, height: 28, borderRadius: '9px', display: 'grid', placeItems: 'center', flexShrink: 0, color: t.palette.mode === 'dark' ? '#8cc8ff' : '#0b63d6', background: t.palette.mode === 'dark' ? 'rgba(74,152,245,0.16)' : 'rgba(11,99,214,0.09)' })}>
        <Icon size={15} strokeWidth={2.2} />
      </Box>
      <Typography sx={{ fontSize: 14.5, fontWeight: 600 }}>{text}</Typography>
    </Stack>
  )
}
