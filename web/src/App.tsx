import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link as RouterLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Alert, Avatar, Badge, Box, Snackbar, Button, ButtonBase, Collapse, Divider, IconButton, InputBase, Menu, MenuItem, Popover, Tooltip, Typography,
} from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import { Eraser,
  BarChart3, Bell, BookOpen, CalendarDays, CopyCheck, ChevronDown, ChevronRight, Cross, DatabaseBackup, FileCheck2, History, Home, KeyRound, LayoutDashboard, LogOut,
  MapPinned, Moon, Plus, ScrollText, Search, Settings as SettingsIcon, Sun, UserCog, Users, type LucideIcon,
} from 'lucide-react'
import { api, qs, type Settings } from './api'
import { AuthGate, useAuth } from './auth'
import { listPath, useMeta } from './meta'
import { SERIF, gradient, glassSx, type Accent } from './theme'
import { IconBadge, menuIcon, moduleIcon } from './components/ui'
import { roleLabel } from './roles'
import { AppearanceButton, SeasonDecor, useAppearance } from './appearance'
import { todayIso } from './format'
import Dashboard from './pages/Dashboard'
import Families from './pages/Families'
import FamilyDetailPage from './pages/FamilyDetail'
import ParishionerDetailPage from './pages/ParishionerDetail'
import IssueCertificatePage from './pages/IssueCertificate'
import CleanupPage from './pages/Cleanup'
import Certificates from './pages/Certificates'
import CertificatePrint from './pages/CertificatePrint'
import SettingsPage from './pages/Settings'
import ImportReportPage from './pages/ImportReport'
import ModuleList from './pages/ModuleList'
import ModuleRecord from './pages/ModuleRecord'
import CalendarPage from './pages/Calendar'
import SearchPage from './pages/Search'
import ReviewPage from './pages/Review'
import WardsPage from './pages/Wards'
import FamilyListPrint from './pages/FamilyListPrint'
import FamilyTreePage from './pages/FamilyTree'
import RegistersPage from './pages/Registers'
import ReportsPage from './pages/Reports'
import { AuditLogPage, BackupsPage, ChangePasswordDialog, UsersPage } from './pages/Admin'

const SIDEBAR = 284
const GAP = 16

export default function App() {
  const { pathname } = useLocation()
  // The certificate print view is a bare white page: no glass, no menus — just the A4 sheet.
  if (/^\/certificates\/[^/]+\/print/.test(pathname)) {
    return <AuthGate><Routes><Route path="/certificates/:id/print" element={<CertificatePrint />} /></Routes></AuthGate>
  }
  return (
    <>
      <ModeClass />
      <Notifier />
      <div className="mesh-bg" />
      <SeasonDecor />
      <AuthGate><Shell /></AuthGate>
    </>
  )
}

/** App-wide messages from anywhere (window event 'app-notify' with a string[] detail). */
function Notifier() {
  const [msgs, setMsgs] = useState<string[] | null>(null)
  useEffect(() => {
    const on = (e: Event) => setMsgs((e as CustomEvent<string[]>).detail)
    window.addEventListener('app-notify', on)
    return () => window.removeEventListener('app-notify', on)
  }, [])
  return (
    <Snackbar open={!!msgs} autoHideDuration={9000} onClose={() => setMsgs(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
      <Alert severity="success" onClose={() => setMsgs(null)} sx={{ maxWidth: 460 }}>
        Also updated:
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{msgs?.map((m) => <li key={m}>{m}</li>)}</Box>
      </Alert>
    </Snackbar>
  )
}

/** Mirrors the light/dark choice as a class on <html> for the plain-CSS parts (mesh background, scrollbars). */
function ModeClass() {
  const mode = useResolvedMode()
  useEffect(() => { document.documentElement.classList.toggle('dark', mode === 'dark') }, [mode])
  return null
}

function useResolvedMode(): 'light' | 'dark' {
  const { mode, systemMode } = useColorScheme()
  return (mode === 'system' ? systemMode : mode) === 'dark' ? 'dark' : 'light'
}

function Shell() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Sidebar />
      <Box sx={{ ml: `${SIDEBAR + GAP * 2}px`, mr: `${GAP}px`, pt: `${GAP}px`, pb: 4, minWidth: 0 }}>
        <Header />
        <Box component="main" sx={{ mt: 3, px: { xs: 0.5, md: 1 } }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/registers" element={<RegistersPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/families" element={<Families />} />
            <Route path="/reports/family-list" element={<FamilyListPrint />} />
            <Route path="/families/:id" element={<FamilyDetailPage />} />
            <Route path="/families/:id/tree" element={<FamilyTreePage />} />
            <Route path="/parishioners" element={<ModuleList moduleKey="parishioners" />} />
            <Route path="/parishioners/:id" element={<ParishionerDetailPage />} />
            <Route path="/m/wards" element={<WardsPage />} />
            <Route path="/m/:module" element={<ModuleList />} />
            <Route path="/m/:module/new" element={<ModuleRecord mode="new" />} />
            <Route path="/m/:module/:id" element={<CustomRedirect />} />
            <Route path="/m/:module/:id/edit" element={<ModuleRecord mode="edit" />} />
            <Route path="/issue" element={<IssueCertificatePage />} />
            <Route path="/certificates" element={<Certificates />} />
            <Route path="/baptisms" element={<Navigate to="/m/baptisms" replace />} />
            <Route path="/baptisms/:id" element={<OldBaptismRedirect />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/backups" element={<BackupsPage />} />
            <Route path="/activity" element={<AuditLogPage />} />
            <Route path="/import" element={<ImportReportPage />} />
            <Route path="/review" element={<ReviewPage />} />
            <Route path="/cleanup" element={<CleanupPage />} />
            <Route path="*" element={<Typography>Page not found.</Typography>} />
          </Routes>
        </Box>
      </Box>
    </Box>
  )
}

// ============================================================================ sidebar

function NavLink({ to, label, sub, icon, accent, active, dense }: {
  to: string; label: string; sub?: string; icon?: LucideIcon; accent?: Accent; active: boolean; dense?: boolean
}) {
  return (
    <ButtonBase component={RouterLink} to={to} sx={(t) => ({
      width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 1.25, py: dense ? 0.6 : 0.9, borderRadius: '14px', mb: 0.25,
      color: 'text.primary', textAlign: 'left', transition: 'background .18s ease, box-shadow .18s ease',
      '&:hover': { background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.75)' },
      ...(active && {
        background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.9)',
        boxShadow: t.palette.mode === 'dark'
          ? 'inset 0 1px 0 rgba(255,255,255,0.08), 0 0 0 1px rgba(255,255,255,0.10), 0 8px 24px -8px rgba(120,130,255,0.45)'
          : 'inset 0 1px 0 #fff, 0 0 0 1px rgba(255,255,255,0.9), 0 8px 22px -8px rgba(var(--accent-rgb),0.35)',
      }),
    })}>
      {icon ? <IconBadge icon={icon} accent={accent} size={dense ? 26 : 32} /> : <Box sx={{ width: 26 }} />}
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" noWrap sx={{ fontWeight: active ? 700 : 550, fontSize: dense ? 13 : 14 }}>{label}</Typography>
        {sub && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', lineHeight: 1.2 }}>{sub}</Typography>}
      </Box>
    </ButtonBase>
  )
}

function Sidebar() {
  const { pathname } = useLocation()
  const { user, isAdmin, logout } = useAuth()
  const meta = useMeta()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const wards = useQuery({ queryKey: ['m', 'wards', 'count'], queryFn: () => api.get<{ total: number }>('/m/wards?pageSize=1') })
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [account, setAccount] = useState<HTMLElement | null>(null)
  const [changePw, setChangePw] = useState(false)
  const mode = useResolvedMode()
  const { setMode } = useColorScheme()

  const active = (to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/'))
  const primaryKeys = new Set(['wards', 'families', 'parishioners'])
  // The sacrament registers are reached from the Registers page (like the old system), not from a long menu group.
  const registerKeys = new Set((meta.data?.modules ?? []).filter((m) => m.menu === 'Registers').map((m) => m.key))
  const onRegisters = active('/registers') || [...registerKeys].some((k) => active(`/m/${k}`))
  const groups = (meta.data?.menus ?? [])
    .filter((menu) => menu !== 'Registers')
    .map((menu) => ({ menu, modules: meta.data!.modules.filter((m) => m.menu === menu && !m.hiddenInMenu && !primaryKeys.has(m.key)) }))
    .filter((g) => g.modules.length > 0)
  const parishName = settings.data?.parishName || 'Parish Records'
  const initials = user.displayName.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(rev|dr|fr|sr)\.?$/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'U'

  return (
    <Box component="nav" sx={(t) => ({
      position: 'fixed', top: GAP, bottom: GAP, left: GAP, width: SIDEBAR, borderRadius: '24px', display: 'flex', flexDirection: 'column',
      zIndex: 10, overflow: 'hidden', ...glassSx(t.palette.mode),
    })}>
      {/* Brand */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.25, pt: 2.5, pb: 2 }}>
        <Box sx={{ width: 46, height: 46, borderRadius: '14px', display: 'grid', placeItems: 'center', color: '#fff', background: gradient('gold'),
          boxShadow: '0 8px 22px -6px rgba(217,150,43,0.6), inset 0 1px 0 rgba(255,255,255,0.5)' }}>
          <Cross size={24} strokeWidth={2.4} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontFamily: SERIF, fontWeight: 700, fontSize: 22, lineHeight: 1.05 }} noWrap title={parishName}>{parishName}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: '0.04em' }}>Parish Management</Typography>
        </Box>
      </Box>

      {/* Navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.25, pb: 1 }}>
        <NavLink to="/" label="Dashboard" icon={LayoutDashboard} accent="blue" active={active('/')} />
        <NavLink to="/m/wards" label="Wards & Zones" sub={wards.data ? `${wards.data.total} wards` : undefined} icon={MapPinned} accent="teal" active={active('/m/wards')} />
        <NavLink to="/families" label="Families & Households" icon={Home} accent="gold" active={active('/families')} />
        <NavLink to="/parishioners" label="Members" icon={Users} accent="blue" active={active('/parishioners')} />
        <NavLink to="/registers" label="Registers" sub={registerKeys.size ? `${registerKeys.size} registers` : undefined} icon={BookOpen} accent="purple" active={onRegisters} />
        <NavLink to="/certificates" label="Certificate Center" icon={ScrollText} accent="coral" active={active('/certificates')} />
        <NavLink to="/reports" label="Reports" icon={BarChart3} accent="teal" active={active('/reports')} />
        <NavLink to="/calendar" label="Calendar" icon={CalendarDays} accent="gold" active={active('/calendar')} />
        {isAdmin && <NavLink to="/settings" label="Parish Settings" icon={SettingsIcon} accent="teal" active={active('/settings')} />}

        <Divider sx={{ my: 1.5, mx: 1 }} />
        {groups.map((g) => {
          const [Icon, accent] = menuIcon[g.menu] ?? [Users, 'blue']
          const isOpen = open[g.menu] ?? g.modules.some((m) => active(listPath(m)) || active(`/m/${m.key}`))
          return (
            <Box key={g.menu}>
              <ButtonBase onClick={() => setOpen((o) => ({ ...o, [g.menu]: !isOpen }))}
                sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 1.25, py: 0.7, borderRadius: '12px', color: 'text.secondary',
                  '&:hover': { color: 'text.primary' } }}>
                <IconBadge icon={Icon} accent={accent} size={26} />
                <Typography variant="body2" sx={{ fontWeight: 650, flex: 1, textAlign: 'left' }}>{g.menu}</Typography>
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </ButtonBase>
              <Collapse in={isOpen}>
                <Box sx={{ pl: 2.5, pb: 0.5 }}>
                  {g.modules.map((m) => <NavLink key={m.key} to={listPath(m)} label={m.title} active={active(listPath(m)) || active(`/m/${m.key}`)} dense />)}
                </Box>
              </Collapse>
            </Box>
          )
        })}

        {isAdmin && (
          <>
            <Divider sx={{ my: 1.5, mx: 1 }} />
            <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, fontSize: 10.5 }}>System</Typography>
            <NavLink to="/users" label="Users" icon={UserCog} accent="blue" active={active('/users')} dense />
            <NavLink to="/backups" label="Backups" icon={DatabaseBackup} accent="teal" active={active('/backups')} dense />
            <NavLink to="/activity" label="Activity log" icon={History} accent="purple" active={active('/activity')} dense />
            <NavLink to="/review" label="Data review" icon={CopyCheck} accent="coral" active={active('/review')} dense />
            <NavLink to="/cleanup" label="Data clean-up" icon={Eraser} accent="purple" active={active('/cleanup')} dense />
            <NavLink to="/import" label="Import report" icon={FileCheck2} accent="gold" active={active('/import')} dense />
          </>
        )}
      </Box>

      {/* Profile & theme */}
      <Box sx={{ p: 1.25 }}>
        <Box sx={(t) => ({
          display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '18px',
          background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
          border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.9)'}`,
        })}>
          <ButtonBase onClick={(e) => setAccount(e.currentTarget)} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0, borderRadius: '12px', justifyContent: 'flex-start', textAlign: 'left' }}>
            <Avatar sx={{ width: 38, height: 38, fontSize: 14, fontWeight: 700, background: gradient('purple') }}>{initials}</Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{user.displayName}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{roleLabel(user.role)}</Typography>
            </Box>
          </ButtonBase>
          <Tooltip title="Sign out">
            <IconButton onClick={() => void logout()} sx={(t) => ({
              width: 38, height: 38, borderRadius: '12px', color: 'text.secondary',
              background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.9)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)', '&:hover': { color: 'error.main' },
            })}>
              <LogOut size={17} />
            </IconButton>
          </Tooltip>
          <Tooltip title={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
            <IconButton onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')} sx={(t) => ({
              width: 38, height: 38, borderRadius: '12px', color: mode === 'dark' ? '#f3c97a' : 'rgb(var(--accent-rgb))',
              background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.9)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)',
            })}>
              {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
      <Menu anchorEl={account} open={!!account} onClose={() => setAccount(null)} anchorOrigin={{ vertical: 'top', horizontal: 'left' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
        <MenuItem disabled><Typography variant="caption">{user.userName} · {roleLabel(user.role)}</Typography></MenuItem>
        <MenuItem onClick={() => { setAccount(null); setChangePw(true) }}><KeyRound size={16} style={{ marginRight: 10 }} />Change password</MenuItem>
        <MenuItem onClick={() => { setAccount(null); void logout() }}><LogOut size={16} style={{ marginRight: 10 }} />Sign out</MenuItem>
      </Menu>
      {changePw && <ChangePasswordDialog onClose={() => setChangePw(false)} />}
    </Box>
  )
}


// ============================================================================ header

interface CalendarItem { kind: string; title: string; subtitle?: string | null; link?: string | null; years?: number | null }

function Header() {
  const nav = useNavigate()
  const { canEdit } = useAuth()
  const meta = useMeta()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const { season, effective, setRite } = useAppearance()
  // the parish's rite names the seasons (Great Fast, Subara …)
  useEffect(() => { if (settings.data) setRite(settings.data.rite ?? null) }, [settings.data?.rite]) // eslint-disable-line react-hooks/exhaustive-deps
  const today = todayIso()
  const cal = useQuery({
    queryKey: ['calendar', today, today],
    queryFn: () => api.get<{ days: { date: string; items: CalendarItem[] }[] }>(`/calendar${qs({ from: today, to: today })}`),
    retry: false,
  })
  const todayItems = cal.data?.days.flatMap((d) => d.items) ?? []
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const [quick, setQuick] = useState<HTMLElement | null>(null)
  const [bell, setBell] = useState<HTMLElement | null>(null)
  const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); input.current?.select() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const quickItems: [string, string][] = [
    ['families', 'New family'], ['parishioners', 'New member'], ['baptisms', 'Record baptism'], ['communions', 'Record First Holy Communion'],
    ['confirmations', 'Record confirmation'], ['marriages', 'Record marriage'], ['deaths', 'Record death'], ['collections', 'New receipt'],
  ]
  const available = quickItems.filter(([k]) => meta.data?.modules.some((m) => m.key === k && m.canCreate))
  const date = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const pill = (t: { palette: { mode: 'light' | 'dark' } }) => ({
    display: { xs: 'none', lg: 'inline-flex' }, alignItems: 'center', gap: 0.75, px: 1.5, height: 40, borderRadius: 999, fontSize: 13, fontWeight: 600,
    whiteSpace: 'nowrap' as const, background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.9)',
    border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
  })

  return (
    <Box sx={(t) => ({
      position: 'sticky', top: GAP, zIndex: 9, display: 'flex', alignItems: 'center', gap: 1.25, px: 1.25, py: 1.1, borderRadius: '22px',
      ...glassSx(t.palette.mode),
    })}>
      {/* Search */}
      <Box component="form" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`) }}
        sx={(t) => ({
          flex: '1 1 420px', maxWidth: 680, mr: 'auto', display: 'flex', alignItems: 'center', gap: 1, px: 1.75, height: 44, borderRadius: 999,
          background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
          border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
          boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)',
          '&:focus-within': { boxShadow: `0 0 0 3px ${t.palette.mode === 'dark' ? 'rgba(142,162,255,0.25)' : 'rgba(var(--accent-rgb),0.18)'}` },
        })}>
        <Search size={18} style={{ opacity: 0.6 }} />
        <InputBase inputRef={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search families, members, wards, certificates…" sx={{ flex: 1, fontSize: 14 }} />
        <Box sx={{ fontSize: 11, fontWeight: 700, px: 0.9, py: 0.3, borderRadius: '7px', color: 'text.secondary', border: 1, borderColor: 'divider', whiteSpace: 'nowrap' }}>
          {isMac ? '⌘ K' : 'Ctrl K'}
        </Box>
      </Box>

      {canEdit && available.length > 0 && (
        <Button onClick={(e) => setQuick(e.currentTarget)} startIcon={<Plus size={18} />}
          sx={{ height: 42, px: 2.25, borderRadius: 999, color: '#3b2604', background: gradient('gold'), fontWeight: 700,
            boxShadow: '0 8px 20px -6px rgba(217,150,43,0.6), inset 0 1px 0 rgba(255,255,255,0.55)',
            '&:hover': { background: gradient('gold'), transform: 'translateY(-1px)', boxShadow: '0 12px 26px -8px rgba(217,150,43,0.7), inset 0 1px 0 rgba(255,255,255,0.55)' } }}>
          Quick Record
        </Button>
      )}
      <Menu anchorEl={quick} open={!!quick} onClose={() => setQuick(null)}>
        {available.map(([k, label]) => (
          <MenuItem key={k} onClick={() => { setQuick(null); nav(`/m/${k}/new`) }}>
            {(() => { const [I, a] = moduleIcon[k] ?? [Plus, 'blue' as Accent]; return <Box sx={{ mr: 1.5 }}><IconBadge icon={I} accent={a} size={26} /></Box> })()}
            {label}
          </MenuItem>
        ))}
      </Menu>

      <Tooltip title="Parish today">
        <IconButton onClick={(e) => setBell(e.currentTarget)} sx={(t) => ({ ...pill(t), width: 42, height: 42, display: 'inline-flex', justifyContent: 'center', px: 0 })}>
          <Badge badgeContent={todayItems.length} color="error" max={99}><Bell size={19} /></Badge>
        </IconButton>
      </Tooltip>
      <AppearanceButton buttonSx={(t: { palette: { mode: 'light' | 'dark' } }) => ({ ...pill(t), width: 42, height: 42, display: 'inline-flex', justifyContent: 'center', px: 0 })} />
      <Popover open={!!bell} anchorEl={bell} onClose={() => setBell(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ p: 2, width: 340, maxHeight: 420, overflowY: 'auto' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Today in the parish</Typography>
          {todayItems.length === 0 && <Typography variant="body2" color="text.secondary">No birthdays, anniversaries or events today.</Typography>}
          {todayItems.map((it, i) => (
            <Box key={i} sx={{ py: 0.75, borderBottom: i < todayItems.length - 1 ? 1 : 0, borderColor: 'divider' }}>
              <Typography variant="body2">
                <b style={{ textTransform: 'capitalize' }}>{kindLabel[it.kind] ?? it.kind}</b> ·{' '}
                {it.link ? <RouterLink to={it.link} onClick={() => setBell(null)}>{it.title}</RouterLink> : it.title}
                {it.years != null ? ` (${it.years})` : ''}
              </Typography>
              {it.subtitle && <Typography variant="caption" color="text.secondary">{it.subtitle}</Typography>}
            </Box>
          ))}
          <Button component={RouterLink} to="/calendar" onClick={() => setBell(null)} size="small" sx={{ mt: 1 }}>Open calendar</Button>
        </Box>
      </Popover>

      <Box sx={pill}><CalendarDays size={16} />{date}</Box>
      <Tooltip title={season.greeting ?? `${season.name}`}>
        <Box sx={(t) => ({ ...pill(t), color: t.palette.mode === 'dark' ? '#c9b6ff' : `rgb(${effective.rgb})` })}>
          <Box sx={{ width: 8, height: 8, borderRadius: 99, background: t => t.palette.mode === 'dark' ? gradient('purple') : `rgb(${effective.rgb})` }} />
          {season.name}{season.detail ? ` · ${season.detail}` : ''}
          {season.candles > 0 && (
            <Box component="span" aria-label={`${season.candles} Advent candles lit`} sx={{ display: 'inline-flex', gap: '3px', ml: 0.5 }}>
              {[1, 2, 3, 4].map((n) => (
                <Box key={n} component="span" sx={{ width: 6, height: 11, borderRadius: '3px 3px 1px 1px', position: 'relative',
                  background: n === 3 ? '#e58db0' : '#8a63c4', opacity: n <= season.candles ? 1 : 0.25 }}>
                  {n <= season.candles && <Box component="span" sx={{ position: 'absolute', left: '50%', top: -5, transform: 'translateX(-50%)', width: 4, height: 5, borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: '#f6b93b', boxShadow: '0 0 6px 1px rgba(246,185,59,0.7)' }} />}
                </Box>
              ))}
            </Box>
          )}
        </Box>
      </Tooltip>
    </Box>
  )
}

export const kindLabel: Record<string, string> = {
  birthday: 'Birthday', wedding: 'Wedding anniversary', death: 'Death anniversary', ordination: 'Ordination anniversary',
  profession: 'Profession anniversary', event: 'Event', feast: 'Ward feast',
}

// ============================================================================ helpers

/** Families and parishioners have richer custom screens; everything else uses the generic record view. */
function CustomRedirect() {
  const { module, id } = useParams()
  const meta = useMeta()
  const m = meta.data?.modules.find((x) => x.key === module)
  if (m?.customRoute) return <Navigate to={`${m.customRoute}/${id}`} replace />
  return <ModuleRecord mode="view" />
}

function OldBaptismRedirect() {
  const { id } = useParams()
  return <Navigate to={`/m/baptisms/${id}`} replace />
}

export function Placeholder({ children }: { children: ReactNode }) { return <>{children}</> }
