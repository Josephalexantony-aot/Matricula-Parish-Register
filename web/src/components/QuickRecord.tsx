import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Menu, MenuItem } from '@mui/material'
import { Plus, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth'
import { useMeta } from '../meta'
import type { Accent } from '../theme'
import { IconBadge, moduleIcon } from './ui'

const ITEMS: [string, string][] = [
  ['families', 'New family'], ['parishioners', 'New member'], ['baptisms', 'Record baptism'], ['communions', 'Record First Holy Communion'],
  ['confirmations', 'Record confirmation'], ['marriages', 'Record marriage'], ['deaths', 'Record death'], ['collections', 'New receipt'],
]

/**
 * The two big dashboard buttons share one look: a pill in a colour of the CDMS blue family (not the same blue as the name),
 * white text, and the icon in a small circle. Quick Record is azure; Issue Certificate is deep indigo.
 */
export const CTA = {
  quick: { bg: 'linear-gradient(135deg, #22b8ee 0%, #0b78d6 100%)', shadow: 'rgba(11,120,214,0.55)' },
  issue: { bg: 'linear-gradient(135deg, #5873f2 0%, #2236a6 100%)', shadow: 'rgba(34,54,166,0.55)' },
  backup: { bg: 'linear-gradient(135deg, #2fc49a 0%, #0f8a68 100%)', shadow: 'rgba(15,138,104,0.5)' },
}

export const bigButtonSx = (c: { bg: string; shadow: string }) => ({
  height: 46, pl: 1, pr: 2.75, gap: 1.1, borderRadius: 999, fontWeight: 700, fontSize: 14.5, whiteSpace: 'nowrap' as const,
  color: '#fff', background: c.bg, overflow: 'visible',
  boxShadow: `0 10px 24px -8px ${c.shadow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
  transition: 'transform .16s ease, box-shadow .16s ease',
  '&:hover': { background: c.bg, transform: 'translateY(-1px)', boxShadow: `0 14px 30px -10px ${c.shadow}, inset 0 1px 0 rgba(255,255,255,0.4)` },
})

/** The button's icon, in a small circle (the rings of the Issue Certificate wave are drawn around it by CSS). */
export function CtaIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Box component="span" className="cta-icon"><Icon size={17} strokeWidth={2.3} /></Box>
}

/** "Quick Record": a menu of the records staff add most often (only what the signed-in user may create). */
export function QuickRecordButton() {
  const nav = useNavigate()
  const { canEdit } = useAuth()
  const meta = useMeta()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const available = ITEMS.filter(([k]) => meta.data?.modules.some((m) => m.key === k && m.canCreate))
  if (!canEdit || available.length === 0) return null
  return (
    <>
      <Button onClick={(e) => setAnchor(e.currentTarget)} sx={bigButtonSx(CTA.quick)}>
        <CtaIcon icon={Plus} />
        Quick Record
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {available.map(([k, label]) => (
          <MenuItem key={k} onClick={() => { setAnchor(null); nav(`/m/${k}/new`) }}>
            {(() => { const [I, a] = moduleIcon[k] ?? [Plus, 'blue' as Accent]; return <Box sx={{ mr: 1.5 }}><IconBadge icon={I} accent={a} size={26} /></Box> })()}
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
