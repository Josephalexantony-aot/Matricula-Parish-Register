import { ErrorBoundary } from './components/ErrorBoundary'
import WardListPrint from './pages/WardListPrint'
import ReligiousMembersPage from './pages/ReligiousMembers'
import ReligiousListPrint from './pages/ReligiousListPrint'
import UorMembers from './pages/UorMembers'
import { resumeAdminKeep } from './components/DeleteCertificate'
import TombsListPrint from './pages/TombsListPrint'
import MarriageListPrint from './pages/MarriageListPrint'
import MembersListPrint from './pages/MembersListPrint'
import AttentionPrint from './pages/AttentionPrint'
import MissingDatesPage from './pages/MissingDates'
import MissingDatesPrint from './pages/MissingDatesPrint'
import AalmasthithiBook from './pages/AalmasthithiBook'
import { ProductTour, startTour } from './components/ProductTour'
import { createContext, useContext, useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link as RouterLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Badge, Box, Snackbar, Button, ButtonBase, Collapse, Divider, IconButton, InputBase, Popover, Tooltip, Typography,
} from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import { ArrowLeft, Compass, Eraser, X,
  BarChart3, Bell, BookOpen, CalendarDays, CopyCheck, ChevronDown, ChevronRight, DatabaseBackup, FileCheck2, History, House, Houses, Lock, LockOpen,
  AlertTriangle, Church, MapPinned, Moon, ScrollText, Search, Settings as SettingsIcon, Sun, Users, type LucideIcon,
  UserX,
} from 'lucide-react'
import { api, qs, type Settings } from './api'
import { AdminGate, AuthGate, useAdminState } from './auth'
import { listPath, useMeta } from './meta'
import { SERIF, glassSx, type Accent } from './theme'
import { IconBadge, menuIcon } from './components/ui'
import { AppearanceButton, MistDecor, SkyClouds } from './appearance'
import { CdmsIdentity, CdmsLogo } from './components/Identity'
import { Splash } from './components/Splash'
import { CTA, CtaIcon, bigButtonSx } from './components/QuickRecord'
import { todayIso } from './format'
import Dashboard from './pages/Dashboard'
import Families from './pages/Families'
import FamilyDetailPage from './pages/FamilyDetail'
import ParishionerDetailPage from './pages/ParishionerDetail'
import MemberEntryPage from './pages/MemberEntry'
import MembersPage from './pages/Members'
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
import AttentionPage from './pages/Attention'
import WardsPage from './pages/Wards'
import FamilyListPrint from './pages/FamilyListPrint'
import RegistersPage from './pages/Registers'
import ReportsPage from './pages/Reports'
import { AuditLogPage, BackupsPage } from './pages/Admin'

const SIDEBAR = 284
const SIDEBAR_COLLAPSED = 84
const GAP = 16
/** The sidebar shows only icons when collapsed (click the logo to switch); remembered on this computer. */
const Collapsed = createContext(false)
const COLLAPSE_KEY = 'cdms.sidebarCollapsed'

export default function App() {
  const { pathname } = useLocation()
  // The certificate print view is a bare white page: no glass, no menus — just the A4 sheet.
  if (/^\/certificates\/[^/]+\/print/.test(pathname)) {
    return <AuthGate><Routes><Route path="/certificates/:id/print" element={<CertificatePrint />} /></Routes></AuthGate>
  }
  return (
    <>
      <ModeClass />
      {/* the opening animation, once per browser tab */}
      <Splash />
      <Notifier />
      <div className="mesh-bg" />
      <MistDecor />
      <SkyClouds />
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
  const { mode, systemMode } = useColorScheme()
  useLayoutEffect(() => {
    // Until the mode is known, keep what the start-up script in index.html chose (otherwise the page flashes light first).
    const resolved = mode === 'system' ? systemMode : mode
    if (resolved !== 'light' && resolved !== 'dark') return
    document.documentElement.classList.toggle('dark', resolved === 'dark')
  }, [mode, systemMode])
  return null
}

function useResolvedMode(): 'light' | 'dark' {
  const { mode, systemMode } = useColorScheme()
  return (mode === 'system' ? systemMode : mode) === 'dark' ? 'dark' : 'light'
}

function Shell() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  // A "delete, keep unlocked 5 minutes" still running (e.g. after a reload): lock when it ends.
  useEffect(() => { resumeAdminKeep() }, [])
  // Leaving the administrator's pages (Backups, Data clean-up) locks them again at once.
  const qcShell = useQueryClient()
  const lastPath = useRef(pathname)
  useEffect(() => {
    const adminPage = (p: string) => p === '/backups' || p.startsWith('/backups/') || p === '/cleanup' || p.startsWith('/cleanup/')
    if (adminPage(lastPath.current) && !adminPage(pathname))
      void api.post('/admin/lock', {}).catch(() => undefined).then(() => qcShell.invalidateQueries({ queryKey: ['admin-state'] }))
    lastPath.current = pathname
  }, [pathname, qcShell])
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } })
  useEffect(() => { try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0') } catch { /* private mode */ } }, [collapsed])
  const width = collapsed ? SIDEBAR_COLLAPSED : SIDEBAR
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Collapsed.Provider value={collapsed}>
        <Sidebar onToggle={() => setCollapsed((c) => !c)} />
      </Collapsed.Provider>
      <ProductTour />
      <Box sx={{ ml: `${width + GAP * 2}px`, mr: `${GAP}px`, pt: `${GAP}px`, pb: 4, minWidth: 0, transition: 'margin-left .28s ease' }}>
        <Header />
        <Box component="main" sx={{ mt: 3, px: { xs: 0.5, md: 1 } }}>
          <ErrorBoundary key={pathname} what="This page">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/registers" element={<RegistersPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/families" element={<Families />} />
            <Route path="/reports/family-list" element={<FamilyListPrint />} />
            <Route path="/reports/ward-list" element={<WardListPrint />} />
            <Route path="/reports/aalmasthithi-book" element={<AalmasthithiBook />} />
            <Route path="/families/:id" element={<FamilyDetailPage />} />
            <Route path="/parishioners" element={<MembersPage />} />
            <Route path="/parishioners/:id" element={<ParishionerDetailPage />} />
            <Route path="/m/wards" element={<WardsPage />} />
            <Route path="/m/religiousMembers" element={<ReligiousMembersPage />} />
            <Route path="/reports/religious-list" element={<ReligiousListPrint />} />
            <Route path="/uor-members" element={<UorMembers />} />
            <Route path="/reports/tombs-list" element={<TombsListPrint />} />
            <Route path="/reports/marriage-list" element={<MarriageListPrint />} />
            <Route path="/reports/members-list" element={<MembersListPrint />} />
            <Route path="/m/:module" element={<ModuleList />} />
            {/* New member (from Members or a family's Add member): the old +R form with the registers */}
            <Route path="/m/parishioners/new" element={<MemberEntryPage />} />
            <Route path="/m/parishioners/:id/edit" element={<MemberEntryPage edit />} />
            <Route path="/m/:module/new" element={<ModuleRecord mode="new" />} />
            <Route path="/m/:module/:id" element={<CustomRedirect />} />
            <Route path="/m/:module/:id/edit" element={<ModuleRecord mode="edit" />} />
            <Route path="/issue" element={<IssueCertificatePage />} />
            <Route path="/certificates" element={<Certificates />} />
            <Route path="/baptisms" element={<Navigate to="/m/baptisms" replace />} />
            <Route path="/baptisms/:id" element={<OldBaptismRedirect />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/backups" element={<AdminGate title="Backups"><BackupsPage /></AdminGate>} />
            <Route path="/activity" element={<AuditLogPage />} />
            <Route path="/import" element={<ImportReportPage />} />
            <Route path="/review" element={<ReviewPage />} />
            <Route path="/attention" element={<AttentionPage />} />
            <Route path="/attention/print" element={<AttentionPrint />} />
            <Route path="/attention/dates" element={<MissingDatesPage />} />
            <Route path="/attention/dates/print" element={<MissingDatesPrint />} />
            <Route path="/cleanup" element={<AdminGate title="Data clean-up"><CleanupPage /></AdminGate>} />
            <Route path="*" element={<Typography>Page not found.</Typography>} />
          </Routes>
          </ErrorBoundary>
        </Box>
      </Box>
    </Box>
  )
}

// ============================================================================ sidebar

function NavLink({ to, label, sub, icon, accent, active, dense }: {
  to: string; label: string; sub?: string; icon?: LucideIcon; accent?: Accent; active: boolean; dense?: boolean
}) {
  const collapsed = useContext(Collapsed)
  const link = (
    <ButtonBase component={RouterLink} to={to} aria-label={label} data-tour={`nav:${to}`} sx={(t) => ({
      width: '100%', justifyContent: collapsed ? 'center' : 'flex-start', gap: 1.5, px: 1.25, py: dense ? 0.6 : 0.9, borderRadius: '14px', mb: 0.25,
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
      {!collapsed && (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: active ? 700 : 550, fontSize: dense ? 13 : 14 }}>{label}</Typography>
          {sub && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', lineHeight: 1.2 }}>{sub}</Typography>}
        </Box>
      )}
    </ButtonBase>
  )
  return collapsed ? <Tooltip title={label} placement="right">{link}</Tooltip> : link
}

function Sidebar({ onToggle }: { onToggle: () => void }) {
  const collapsed = useContext(Collapsed)
  const { pathname } = useLocation()
  const admin = useAdminState()
  const lock = () => api.post('/admin/lock', {}).then(() => admin.refetch())
  const meta = useMeta()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const wards = useQuery({ queryKey: ['m', 'wards', 'count'], queryFn: () => api.get<{ total: number }>('/m/wards?pageSize=1') })
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const mode = useResolvedMode()
  const { setMode } = useColorScheme()

  const active = (to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/'))
  const primaryKeys = new Set(['wards', 'families', 'parishioners', 'religiousMembers'])
  // The sacrament registers are reached from the Registers page (like the old system), not from a long menu group.
  const registerKeys = new Set((meta.data?.modules ?? []).filter((m) => m.menu === 'Registers').map((m) => m.key))
  const onRegisters = active('/registers') || [...registerKeys].some((k) => active(`/m/${k}`))
  const groups = (meta.data?.menus ?? [])
    .filter((menu) => menu !== 'Registers')
    .map((menu) => ({ menu, modules: meta.data!.modules.filter((m) => m.menu === menu && !m.hiddenInMenu && !primaryKeys.has(m.key)) }))
    .filter((g) => g.modules.length > 0)
  const parishName = settings.data?.churchName || settings.data?.parishName || 'Parish'

  return (
    <Box component="nav" sx={(t) => ({
      position: 'fixed', top: GAP, bottom: GAP, left: GAP, width: collapsed ? SIDEBAR_COLLAPSED : SIDEBAR, borderRadius: '24px', display: 'flex', flexDirection: 'column',
      zIndex: 10, overflow: 'hidden', transition: 'width .28s ease', ...glassSx(t.palette.mode),
    })}>
      {/* Brand: the application name; the parish name sits under it. Clicking it collapses / expands the menu. */}
      <Tooltip title={collapsed ? 'Expand the menu' : 'Collapse the menu (icons only)'} placement="right">
        <ButtonBase onClick={onToggle} data-tour="brand" aria-label={collapsed ? 'Expand the menu' : 'Collapse the menu'} aria-expanded={!collapsed}
          sx={{ display: 'block', textAlign: 'left', px: collapsed ? 0 : 2.25, pt: 2.25, pb: 1.5, borderRadius: '24px 24px 12px 12px',
            '&:hover': { backgroundColor: 'rgba(var(--accent-rgb), 0.06)' } }}>
          {collapsed
            ? <Box sx={{ display: 'grid', placeItems: 'center' }}><CdmsLogo size={52} /></Box>
            : (
              <>
                <CdmsIdentity size="sidebar" />
                <Typography sx={{ fontFamily: SERIF, fontWeight: 700, fontSize: 21, lineHeight: 1.15, mt: 1.25 }} noWrap title={parishName}>{parishName}</Typography>
              </>
            )}
        </ButtonBase>
      </Tooltip>

      {/* Navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', px: 1.25, pb: 1 }}>
        <NavLink to="/" label="Home" icon={House} accent="blue" active={active('/')} />
        <NavLink to="/m/wards" label="Wards" sub={wards.data ? `${wards.data.total} wards` : undefined} icon={MapPinned} accent="teal" active={active('/m/wards')} />
        <NavLink to="/families" label="Families" icon={Houses} accent="gold" active={active('/families')} />
        <NavLink to="/parishioners" label="Members" icon={Users} accent="blue" active={active('/parishioners')} />
        <NavLink to="/m/religiousMembers" label="Religious members" icon={Church} accent="purple" active={active('/m/religiousMembers')} />
        <NavLink to="/uor-members" label="Unauthorized members" icon={UserX} accent="coral" active={active('/uor-members')} />
        <NavLink to="/registers" label="Registers" sub={registerKeys.size ? `${(meta.data?.modules ?? []).filter((m) => registerKeys.has(m.key) && !m.hiddenInMenu).length} registers` : undefined} icon={BookOpen} accent="purple" active={onRegisters} />
        <NavLink to="/certificates" label="Certificate Center" icon={ScrollText} accent="coral" active={active('/certificates')} />
        <NavLink to="/reports" label="Reports" icon={BarChart3} accent="teal" active={active('/reports')} />
        <NavLink to="/calendar" label="Parish Today" icon={CalendarDays} accent="gold" active={active('/calendar')} />
        <NavLink to="/settings" label="Parish Settings" icon={SettingsIcon} accent="teal" active={active('/settings')} />

        <Divider sx={{ my: 1.5, mx: 1 }} />
        {groups.map((g) => {
          const [Icon, accent] = menuIcon[g.menu] ?? [Users, 'blue']
          const isOpen = open[g.menu] ?? g.modules.some((m) => active(listPath(m)) || active(`/m/${m.key}`))
          if (collapsed) return (
            <Tooltip key={g.menu} title={g.menu} placement="right">
              <ButtonBase aria-label={g.menu} onClick={() => { setOpen((o) => ({ ...o, [g.menu]: true })); onToggle() }}
                sx={{ width: '100%', justifyContent: 'center', py: 0.7, borderRadius: '12px', mb: 0.25, '&:hover': { background: 'rgba(var(--accent-rgb),0.08)' } }}>
                <IconBadge icon={Icon} accent={accent} size={26} />
              </ButtonBase>
            </Tooltip>
          )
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

        <Divider sx={{ my: 1.5, mx: 1 }} />
        {!collapsed && <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, fontSize: 10.5 }}>System</Typography>}
        <NavLink to="/attention" label="Needs attention" icon={AlertTriangle} accent="coral" active={active('/attention')} dense />
        <NavLink to="/activity" label="Activity log" icon={History} accent="purple" active={active('/activity')} dense />
        <NavLink to="/review" label="Data review" icon={CopyCheck} accent="coral" active={active('/review')} dense />
        <NavLink to="/import" label="Import report" icon={FileCheck2} accent="gold" active={active('/import')} dense />

        {/* The system administrator's pages: they ask for the administrator password */}
        <Divider sx={{ my: 1.5, mx: 1 }} />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 0.75, px: collapsed ? 0 : 1.5 }}>
          {!collapsed && <Typography variant="overline" color="text.secondary" sx={{ fontSize: 10.5, flex: 1 }}>Administrator</Typography>}
          {admin.data?.unlocked
            ? <Tooltip title="Open on this computer. Click to lock now."><IconButton size="small" onClick={() => void lock()} sx={{ color: 'success.main' }}><LockOpen size={14} /></IconButton></Tooltip>
            : <Tooltip title="Needs the administrator password"><Box component="span" sx={{ display: 'inline-flex', color: 'text.secondary', p: 0.6 }}><Lock size={14} /></Box></Tooltip>}
        </Box>
        <NavLink to="/backups" label="Backups" icon={DatabaseBackup} accent="teal" active={active('/backups')} dense />
        <NavLink to="/cleanup" label="Data clean-up" icon={Eraser} accent="purple" active={active('/cleanup')} dense />
      </Box>

      {/* Light / dark */}
      <Box sx={{ p: 1.25 }}>
        {/* the guided tour of the menu and the top bar */}
        <Tooltip title={collapsed ? 'Product tour' : ''} placement="right">
          <ButtonBase onClick={startTour} data-tour="tour" aria-label="Product tour" sx={(t) => ({
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 1.25,
            p: collapsed ? 0.75 : 1, mb: 1, borderRadius: '14px', color: 'text.primary',
            '&:hover': { background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.75)' },
          })}>
            <IconBadge icon={Compass} accent="gold" size={30} />
            {!collapsed && <Typography variant="body2" sx={{ fontWeight: 650 }}>Product tour</Typography>}
          </ButtonBase>
        </Tooltip>
        <ButtonBase data-tour="mode" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')} aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={collapsed ? (mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme') : undefined} sx={(t) => ({
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 1.25, p: collapsed ? 0.75 : 1.25, borderRadius: '18px',
          background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
          border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.9)'}`,
        })}>
          <Box sx={(t) => ({
            width: 38, height: 38, borderRadius: '12px', display: 'grid', placeItems: 'center', color: mode === 'dark' ? '#f3c97a' : 'rgb(var(--accent-rgb))',
            background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.9)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)',
          })}>
            {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </Box>
          {!collapsed && <Typography variant="body2" sx={{ fontWeight: 650 }}>{mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}</Typography>}
        </ButtonBase>
      </Box>
    </Box>
  )
}


// ============================================================================ header

interface CalendarItem { kind: string; title: string; subtitle?: string | null; link?: string | null; years?: number | null }

function Header() {
  const nav = useNavigate()
  // Back: to the page you were really on before this one (the app's own history), from every page.
  const location = useLocation()
  const canGoBack = location.key !== 'default'
    const today = todayIso()
  const cal = useQuery({
    queryKey: ['calendar', today, today],
    queryFn: () => api.get<{ days: { date: string; items: CalendarItem[] }[] }>(`/calendar${qs({ from: today, to: today })}`),
    retry: false,
  })
  const todayItems = cal.data?.days.flatMap((d) => d.items) ?? []
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const [bell, setBell] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); input.current?.select() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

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
      {/* Back to the previous page */}
      <Tooltip title={canGoBack ? 'Back to the previous page' : 'No previous page'}>
        <span>
          <IconButton data-tour="back" aria-label="Back to the previous page" onClick={() => nav(-1)} disabled={!canGoBack} sx={(t) => ({
            width: 44, height: 44, flexShrink: 0,
            background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
            border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
            '&:hover': { background: 'rgba(var(--accent-rgb),0.10)' },
          })}>
            <ArrowLeft size={20} />
          </IconButton>
        </span>
      </Tooltip>
      {/* Search */}
      <Box component="form" data-tour="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`) }}
        sx={(t) => ({
          flex: '1 1 420px', maxWidth: 680, mr: 'auto', display: 'flex', alignItems: 'center', gap: 1, px: 1.75, height: 44, borderRadius: 999,
          background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
          border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
          boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)',
          '&:focus-within': { boxShadow: `0 0 0 3px ${t.palette.mode === 'dark' ? 'rgba(142,162,255,0.25)' : 'rgba(var(--accent-rgb),0.18)'}` },
        })}>
        <Search size={18} style={{ opacity: 0.6 }} />
        <InputBase inputRef={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search families, members, wards, certificates…" sx={{ flex: 1, fontSize: 14 }}
          onKeyDown={(e) => { if (e.key === 'Escape') setQ('') }} />
        {q && (
          <IconButton size="small" aria-label="Clear the search" onClick={() => { setQ(''); input.current?.focus() }} sx={{ mr: -0.5, opacity: 0.7, '&:hover': { opacity: 1 } }}>
            <X size={17} />
          </IconButton>
        )}
      </Box>

      <Tooltip title="Parish today">
        <IconButton data-tour="bell" aria-label="Today" onClick={(e) => setBell(e.currentTarget)} sx={(t) => ({ ...pill(t), width: 42, height: 42, display: 'inline-flex', justifyContent: 'center', px: 0 })}>
          <Badge badgeContent={todayItems.length} color="error" max={99}><Bell size={19} /></Badge>
        </IconButton>
      </Tooltip>
      <Box component="span" data-tour="appearance" sx={{ display: 'inline-flex' }}><AppearanceButton buttonSx={(t: { palette: { mode: 'light' | 'dark' } }) => ({ ...pill(t), width: 42, height: 42, display: 'inline-flex', justifyContent: 'center', px: 0 })} /></Box>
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
          <Button component={RouterLink} to="/calendar" onClick={() => setBell(null)} size="small" sx={{ mt: 1 }}>Open Parish Today</Button>
        </Box>
      </Popover>

      {/* A fresh copy of all the records, taken now and downloaded (to keep on a USB drive) */}
      <Tooltip title="Downloads a copy of all the records as they are now. Keep it on a USB drive or another computer.">
        {/* same look as the old dashboard call-to-action: blue gradient, icon in a circle with light waves spreading from it */}
        <Button component="a" href="/api/backup/download" download className="cta-wave" data-tour="backup"
          sx={{ ...bigButtonSx(CTA.issue), height: 42, fontSize: 13.5, pl: 0.75, pr: 2, display: { xs: 'none', md: 'inline-flex' } }}>
          <CtaIcon icon={DatabaseBackup} />
          Download Backup
        </Button>
      </Tooltip>
    </Box>
  )
}

export const kindLabel: Record<string, string> = {
  birthday: 'Birthday', wedding: 'Wedding anniversary', death: 'Death anniversary', ordination: 'Ordination anniversary',
  profession: 'Profession anniversary', event: 'Event',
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
