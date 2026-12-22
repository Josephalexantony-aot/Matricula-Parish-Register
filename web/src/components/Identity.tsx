import { Box, Typography } from '@mui/material'
import { Monitor } from 'lucide-react'
import { SERIF } from '../theme'

/** The application's identity: the name shown on the dashboard, the sign-in screen and the sidebar. */
export const IDENTITY = {
  diocese: 'DIOCESE OF KOTHAMANGALAM',
  name: 'CDMS',
  full: 'CENTRALIZED DATA MANAGEMENT SYSTEM',
  product: 'PARISH INFO',
} as const

type Size = 'hero' | 'login' | 'sidebar'

const SIZES: Record<Size, { badge: number; icon: number; diocese: number; name: string | number; full: number; product: number }> = {
  hero: { badge: 96, icon: 46, diocese: 13, name: 'clamp(60px, 7.2vw, 92px)', full: 14, product: 32 },
  login: { badge: 68, icon: 32, diocese: 10.5, name: 54, full: 11, product: 20 },
  sidebar: { badge: 44, icon: 22, diocese: 0, name: 30, full: 0, product: 11.5 },
}

/** Glossy blue "screen" tile, standing in for the monitor of the original identity. */
export function MonitorBadge({ size }: { size: number }) {
  return (
    <Box sx={{
      width: size, height: size, flexShrink: 0, borderRadius: `${Math.round(size * 0.28)}px`, display: 'grid', placeItems: 'center', color: '#fff',
      background: 'linear-gradient(145deg, #55b4ff 0%, #1a73e8 55%, #0b3f9e 100%)',
      boxShadow: '0 10px 26px -8px rgba(26,115,232,0.7), inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -3px 8px rgba(0,30,90,0.25)',
    }}>
      <Monitor size={Math.round(size * 0.5)} strokeWidth={2} />
    </Box>
  )
}

const gradientText = (light: string, dark: string) => (t: { palette: { mode: string } }) => ({
  background: t.palette.mode === 'dark' ? dark : light, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent',
})

/**
 * "DIOCESE OF KOTHAMANGALAM / CDMS / CENTRALIZED DATA MANAGEMENT SYSTEM / PARISH INFO", set as text (there is no logo file).
 * The sidebar version is compact: the name and "PARISH INFO" only.
 */
export function CdmsIdentity({ size }: { size: Size }) {
  const s = SIZES[size]
  const compact = size === 'sidebar'
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: compact ? 1.5 : { xs: 2, md: 3 }, minWidth: 0 }}>
      <MonitorBadge size={s.badge} />
      <Box sx={{ minWidth: 0 }}>
        {!compact && (
          <Typography component="div" sx={(t) => ({
            fontSize: s.diocese, fontWeight: 800, letterSpacing: '0.16em', lineHeight: 1.2, ...gradientText('linear-gradient(90deg,#f0792f,#c0392b)', 'linear-gradient(90deg,#ffa066,#ff7a66)')(t),
          })}>{IDENTITY.diocese}</Typography>
        )}
        <Typography component="div" sx={(t) => ({
          fontSize: s.name, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: compact ? 1 : 0.95, py: compact ? 0 : 0.25,
          ...gradientText('linear-gradient(180deg,#3fa9ff 0%,#0b63d6 55%,#08358f 100%)', 'linear-gradient(180deg,#9bd0ff 0%,#4a98f5 55%,#2563d8 100%)')(t),
          filter: t.palette.mode === 'dark' ? 'drop-shadow(0 4px 10px rgba(74,152,245,0.35))' : 'drop-shadow(0 2px 0 rgba(255,255,255,0.95)) drop-shadow(0 6px 10px rgba(11,99,214,0.30))',
        })}>{IDENTITY.name}</Typography>
        {!compact && (
          <Typography component="div" sx={(t) => ({
            fontSize: { xs: s.full - 2.5, sm: s.full }, fontWeight: 800, letterSpacing: '0.05em', lineHeight: 1.25, ...gradientText('linear-gradient(180deg,#e0453a,#9a1b14)', 'linear-gradient(180deg,#ff9a8c,#ee5d4f)')(t),
          })}>{IDENTITY.full}</Typography>
        )}
        <Typography component="div" sx={(t) => ({
          fontFamily: SERIF, fontSize: compact ? s.product + 1.5 : s.product + 4, fontWeight: compact ? 700 : 600, letterSpacing: compact ? '0.2em' : '0.16em', lineHeight: 1.1, mt: compact ? 0.25 : 0.75,
          color: t.palette.mode === 'dark' ? '#e3b7b1' : '#b2605d',
        })}>{IDENTITY.product}</Typography>
      </Box>
    </Box>
  )
}

/** A short fading line, used on both sides of a heading. */
function Rule({ side, width = 88 }: { side: 'left' | 'right'; width?: number }) {
  return (
    <Box sx={(t) => ({
      width, height: '1.5px', borderRadius: 1, display: { xs: 'none', md: 'block' },
      background: `linear-gradient(${side === 'left' ? '90deg' : '270deg'}, transparent, ${t.palette.mode === 'dark' ? 'rgba(255,160,102,0.75)' : 'rgba(224,90,40,0.7)'})`,
    })} />
  )
}

/**
 * The dashboard masthead: the application's identity centred on the page, without a card around it.
 * Screen badge, "DIOCESE OF KOTHAMANGALAM" between two rules, a large "CDMS", the full name, a diamond divider and "PARISH INFO".
 */
export function CdmsBanner() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', position: 'relative' }}>
      {/* a soft glow behind the badge */}
      <Box sx={(t) => ({
        position: 'absolute', top: -30, width: 340, height: 220, pointerEvents: 'none', zIndex: 0,
        background: t.palette.mode === 'dark' ? 'radial-gradient(closest-side, rgba(60,140,245,0.22), transparent)' : 'radial-gradient(closest-side, rgba(40,140,255,0.20), transparent)',
      })} />
      <Box sx={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <MonitorBadge size={84} />

        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0, md: 2 }, mt: 2.25 }}>
          <Rule side="left" />
          <Typography component="div" sx={(t) => ({
            fontSize: { xs: 10, md: 14 }, fontWeight: 800, letterSpacing: { xs: '0.14em', md: '0.34em' }, pl: { xs: '0.14em', md: '0.34em' }, lineHeight: 1.2, whiteSpace: 'nowrap',
            ...gradientText('linear-gradient(90deg,#f0792f,#c0392b)', 'linear-gradient(90deg,#ffa066,#ff7a66)')(t),
          })}>{IDENTITY.diocese}</Typography>
          <Rule side="right" />
        </Box>

        <Typography component="div" sx={(t) => ({
          fontSize: 'clamp(76px, 10vw, 128px)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 0.95, mt: 0.5, pr: '0.04em',
          ...gradientText('linear-gradient(180deg,#3fa9ff 0%,#0b63d6 55%,#08358f 100%)', 'linear-gradient(180deg,#9bd0ff 0%,#4a98f5 55%,#2563d8 100%)')(t),
          filter: t.palette.mode === 'dark' ? 'drop-shadow(0 6px 16px rgba(74,152,245,0.40))' : 'drop-shadow(0 3px 0 rgba(255,255,255,0.95)) drop-shadow(0 10px 16px rgba(11,99,214,0.30))',
        })}>{IDENTITY.name}</Typography>

        <Typography component="div" sx={(t) => ({
          fontSize: { xs: 10.5, md: 16.5 }, fontWeight: 800, letterSpacing: { xs: '0.04em', md: '0.16em' }, pl: { xs: '0.04em', md: '0.16em' }, lineHeight: 1.3, mt: 1,
          ...gradientText('linear-gradient(180deg,#e0453a,#9a1b14)', 'linear-gradient(180deg,#ff9a8c,#ee5d4f)')(t),
        })}>{IDENTITY.full}</Typography>

        {/* diamond divider */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 1.75 }}>
          <Rule side="left" width={56} />
          <Box sx={{ width: 7, height: 7, transform: 'rotate(45deg)', background: 'linear-gradient(135deg,#f0792f,#c0392b)', borderRadius: '1px' }} />
          <Rule side="right" width={56} />
        </Box>

        <Typography component="div" sx={(t) => ({
          fontFamily: SERIF, fontSize: { xs: 28, md: 42 }, fontWeight: 600, letterSpacing: '0.3em', lineHeight: 1.05, pl: '0.3em',
          color: t.palette.mode === 'dark' ? '#e3b7b1' : '#b2605d',
        })}>{IDENTITY.product}</Typography>
      </Box>
    </Box>
  )
}
