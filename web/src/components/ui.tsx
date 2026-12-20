import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import {
  Archive, BookOpen, Building2, CalendarDays, Church, Cross, Droplets, FileText, Flower2, Gem, GraduationCap, HandCoins,
  HandHeart, Heart, Home, Landmark, LayoutDashboard, Mail, Map, MapPinned, Newspaper, Notebook, Plane, ScrollText, Settings,
  Shield, Sparkles, Users, UsersRound, Wallet, Wheat, type LucideIcon,
} from 'lucide-react'
import { gradient, type Accent } from '../theme'

/** Softly glowing rounded-square gradient icon container. */
export function IconBadge({ icon: Icon, accent = 'blue', size = 44 }: { icon: LucideIcon; accent?: Accent; size?: number }) {
  return (
    <Box sx={{
      width: size, height: size, flexShrink: 0, borderRadius: size > 36 ? '14px' : '10px', display: 'grid', placeItems: 'center',
      background: gradient(accent), color: '#fff',
      boxShadow: (t) => `0 6px 18px -4px ${accentGlow[accent]}, inset 0 1px 0 rgba(255,255,255,0.45)${t.palette.mode === 'dark' ? ', 0 0 24px -6px ' + accentGlow[accent] : ''}`,
    }}>
      <Icon size={size * 0.48} strokeWidth={2.1} />
    </Box>
  )
}

const accentGlow: Record<Accent, string> = {
  gold: 'rgba(217, 150, 43, 0.55)',
  blue: 'rgba(59, 110, 245, 0.5)',
  teal: 'rgba(20, 163, 139, 0.5)',
  coral: 'rgba(232, 90, 122, 0.5)',
  purple: 'rgba(124, 92, 242, 0.5)',
}

/** Soft-tinted status/type pill. */
export function Pill({ children, accent = 'blue' }: { children: ReactNode; accent?: Accent }) {
  const tint: Record<Accent, [string, string, string, string]> = {
    // light bg, light text, dark bg, dark text
    gold: ['rgba(217,150,43,0.14)', '#8a5a0c', 'rgba(240,185,85,0.16)', '#f3c97a'],
    blue: ['rgba(59,110,245,0.12)', '#2c4fc2', 'rgba(106,168,255,0.16)', '#9cc2ff'],
    teal: ['rgba(20,163,139,0.13)', '#0b7a66', 'rgba(79,214,180,0.15)', '#7fe3c8'],
    coral: ['rgba(232,90,122,0.12)', '#b1324f', 'rgba(255,143,143,0.15)', '#ffa9b7'],
    purple: ['rgba(124,92,242,0.12)', '#5a3dc9', 'rgba(183,155,255,0.16)', '#c9b6ff'],
  }
  const [lb, lt, db, dt] = tint[accent]
  return (
    <Box component="span" sx={(t) => ({
      display: 'inline-flex', alignItems: 'center', px: 1.25, py: 0.25, borderRadius: 999, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap',
      background: lb, color: lt, ...t.applyStyles('dark', { background: db, color: dt }),
    })}>{children}</Box>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
      <Typography variant="h6" sx={{ fontSize: 17 }}>{children}</Typography>
      {action}
    </Box>
  )
}

/** Icon and accent for each module / menu, so navigation and dashboard read consistently. */
export const moduleIcon: Record<string, [LucideIcon, Accent]> = {
  dashboard: [LayoutDashboard, 'blue'],
  wards: [MapPinned, 'teal'],
  wardUnits: [Map, 'teal'],
  families: [Home, 'gold'],
  parishioners: [Users, 'blue'],
  religiousMembers: [Church, 'purple'],
  baptisms: [Droplets, 'blue'],
  communions: [Wheat, 'gold'],
  confirmations: [Flower2, 'coral'],
  initiations: [Sparkles, 'teal'],
  betrothals: [Gem, 'purple'],
  marriages: [Heart, 'coral'],
  deaths: [Cross, 'purple'],
  tombs: [Landmark, 'teal'],
  transfers: [Plane, 'blue'],
  certificates: [ScrollText, 'purple'],
  calendar: [CalendarDays, 'coral'],
  settings: [Settings, 'gold'],
  documents: [FileText, 'blue'],
  letters: [Mail, 'teal'],
  news: [Newspaper, 'coral'],
  chronicle: [Notebook, 'gold'],
  archives: [Archive, 'purple'],
  collections: [HandCoins, 'gold'],
  payments: [Wallet, 'coral'],
  institutions: [Building2, 'teal'],
  sundaySchoolStudents: [GraduationCap, 'blue'],
  piousOrganizations: [HandHeart, 'coral'],
}

export const menuIcon: Record<string, [LucideIcon, Accent]> = {
  Parish: [UsersRound, 'blue'],
  Registers: [BookOpen, 'gold'],
  Institutions: [Building2, 'teal'],
  Activities: [CalendarDays, 'coral'],
  Informations: [Newspaper, 'purple'],
  Administration: [Shield, 'blue'],
  Accounts: [Wallet, 'gold'],
}
