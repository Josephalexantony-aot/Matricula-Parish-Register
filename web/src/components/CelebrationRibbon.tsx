import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink } from 'react-router-dom'
import { Box, ButtonBase, Typography } from '@mui/material'
import { Cake, Heart } from 'lucide-react'
import { api, qs } from '../api'
import { todayIso } from '../format'

interface Item { kind: string; title: string; subtitle?: string | null; years?: number | null; link: string }
interface Celebration extends Item { date: string; key: string; copy?: boolean }

/** "25th", "1st", "22nd" … */
const ordinal = (n: number) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || [, 'st', 'nd', 'rd'][n % 100] || 'th'}`

/** At most this many tiles; the full list is in Parish Today. */
const MAX = 40
/**
 * Dashboard ribbon under the masthead: today's birthdays and wedding anniversaries, as tiles.
 * Many tiles drift slowly across (pausing under the mouse); a few float gently in place. Click a tile to open the member.
 * Nothing is shown when there is nothing to celebrate. "Reduce motion" (Windows) keeps them still.
 */
export function CelebrationRibbon() {
  const today = todayIso()
  const cal = useQuery({
    queryKey: ['calendar', today, today],
    queryFn: () => api.get<{ days: { date: string; items: Item[] }[] }>(`/calendar${qs({ from: today, to: today })}`),
    retry: false,
  })
  const all: Celebration[] = (cal.data?.days ?? []).flatMap((d) => d.items
    .filter((i) => i.kind === 'birthday' || i.kind === 'wedding')
    .map((i, n) => ({ ...i, date: d.date, key: `${d.date}-${i.kind}-${n}-${i.link}` })))
  if (all.length === 0) return null
  const items = all.slice(0, MAX)

  const moving = items.length >= 5
  // Moving: the row is drawn twice and slides by half its width, so it loops without a jump. ~6 s per tile.
  const row = moving ? [...items, ...items.map((x) => ({ ...x, key: `${x.key}-2`, copy: true }))] : items
  return (
    <Box sx={{ mt: 3 }}>
      <Box className={moving ? 'celebrations moving' : 'celebrations'} sx={{
        overflow: 'hidden', pt: 1.25, pb: 1,
        // soft edges where the tiles come in and go out
        ...(moving && { maskImage: 'linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent)' }),
      }}>
        <Box className="celebrations-track" sx={{
          display: 'flex', gap: 1.5, width: moving ? 'max-content' : '100%', justifyContent: moving ? 'flex-start' : 'center', flexWrap: moving ? 'nowrap' : 'wrap',
          ...(moving && { animation: `celebrations-drift ${items.length * 6}s linear infinite` }),
        }}>
          {row.map((c, i) => <Tile key={c.key} c={c} index={i} />)}
        </Box>
      </Box>
    </Box>
  )
}

function Tile({ c, index }: { c: Celebration; index: number }) {
  const birthday = c.kind === 'birthday'
  const Icon = birthday ? Cake : Heart
  // warm orange for birthdays, fresh green for wedding anniversaries (the tile itself glows blue-white)
  const accent = birthday ? '#d9661b' : '#0f8a5f'
  const what = birthday
    ? (c.years != null ? `${ordinal(c.years)} birthday` : 'Birthday')
    : (c.years != null ? `${ordinal(c.years)} wedding anniversary` : 'Wedding anniversary')
  return (
    <ButtonBase component={RouterLink} to={c.link} className={c.copy ? 'celebration-tile copy' : 'celebration-tile'} tabIndex={c.copy ? -1 : undefined} aria-hidden={c.copy || undefined}
      sx={(t) => ({
        flexShrink: 0, width: 205, display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.6, textAlign: 'left', borderRadius: '14px',
        animationDelay: `${(index % 5) * -1.1}s`,
        background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.88)',
        // a soft blue-white glow for every tile (the icon and text keep the gold / blue that tell birthdays from anniversaries)
        border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(170,200,255,0.45)' : 'rgba(255,255,255,0.95)'}`,
        boxShadow: t.palette.mode === 'dark'
          ? '0 0 0 1px rgba(120,170,255,0.25), 0 0 16px rgba(110,165,255,0.35), 0 8px 20px -10px rgba(0,0,0,0.5)'
          : '0 0 0 1px rgba(147,197,253,0.55), 0 0 16px rgba(96,165,250,0.35), 0 8px 20px -10px rgba(37,99,235,0.35)',
        transition: 'transform .15s ease, box-shadow .15s ease',
        '&:hover': {
          transform: 'translateY(-3px)',
          boxShadow: t.palette.mode === 'dark'
            ? '0 0 0 1px rgba(140,185,255,0.4), 0 0 24px rgba(110,165,255,0.5), 0 12px 26px -10px rgba(0,0,0,0.55)'
            : '0 0 0 1px rgba(147,197,253,0.8), 0 0 24px rgba(96,165,250,0.5), 0 12px 26px -10px rgba(37,99,235,0.45)',
        },
      })}>
      <Box sx={{ width: 28, height: 28, borderRadius: '9px', display: 'grid', placeItems: 'center', flexShrink: 0, color: '#fff',
        background: birthday ? 'linear-gradient(135deg, #fbb064, #e0661b)' : 'linear-gradient(135deg, #5fd6a6, #0f8a5f)',
        boxShadow: `0 6px 14px -6px ${accent}` }}>
        <Icon size={14} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" noWrap sx={{ fontWeight: 700, fontSize: 13, lineHeight: 1.3 }} title={c.title}>{c.title}</Typography>
        <Typography variant="caption" noWrap sx={(t) => ({ display: 'block', color: t.palette.mode === 'dark' ? (birthday ? '#ffb070' : '#6fe0b4') : accent, fontWeight: 700, lineHeight: 1.25, fontSize: 11 })}>{what}{c.subtitle ? <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>{` · ${c.subtitle}`}</Box> : null}</Typography>
      </Box>
    </ButtonBase>
  )
}
