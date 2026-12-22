import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Menu, MenuItem } from '@mui/material'
import { Plus } from 'lucide-react'
import { useAuth } from '../auth'
import { useMeta } from '../meta'
import { gradient, type Accent } from '../theme'
import { IconBadge, moduleIcon } from './ui'

const ITEMS: [string, string][] = [
  ['families', 'New family'], ['parishioners', 'New member'], ['baptisms', 'Record baptism'], ['communions', 'Record First Holy Communion'],
  ['confirmations', 'Record confirmation'], ['marriages', 'Record marriage'], ['deaths', 'Record death'], ['collections', 'New receipt'],
]

/** Shape shared by the two big buttons on the dashboard (Quick Record, Issue Certificate). */
export const bigButtonSx = {
  height: 46, px: 2.75, borderRadius: 999, fontWeight: 700, fontSize: 14.5, whiteSpace: 'nowrap' as const,
  transition: 'transform .16s ease, box-shadow .16s ease', '&:hover': { transform: 'translateY(-1px)' },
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
      <Button onClick={(e) => setAnchor(e.currentTarget)} startIcon={<Plus size={19} />}
        sx={{ ...bigButtonSx, color: '#3b2604', background: gradient('gold'),
          boxShadow: '0 10px 24px -8px rgba(217,150,43,0.65), inset 0 1px 0 rgba(255,255,255,0.55)',
          '&:hover': { ...bigButtonSx['&:hover'], background: gradient('gold'), boxShadow: '0 14px 30px -10px rgba(217,150,43,0.75), inset 0 1px 0 rgba(255,255,255,0.55)' } }}>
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
