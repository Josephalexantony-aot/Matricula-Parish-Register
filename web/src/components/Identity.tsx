import { Box, Typography } from '@mui/material'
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
  hero: { badge: 110, icon: 46, diocese: 13, name: 'clamp(60px, 7.2vw, 92px)', full: 14, product: 32 },
  login: { badge: 92, icon: 32, diocese: 10.5, name: 54, full: 11, product: 20 },
  sidebar: { badge: 58, icon: 22, diocese: 0, name: 30, full: 0, product: 11.5 },
}

/** The CDMS logo (shield, cross and ribbons), used on the dashboard, the sign-in screen and the sidebar. */
export function CdmsLogo({ size }: { size: number }) {
  return (
    <Box component="img" src="/cdms-logo.png" alt="CDMS" sx={{ width: size, height: size, objectFit: 'contain', flexShrink: 0,
      filter: 'drop-shadow(0 6px 12px rgba(11,63,158,0.25))' }} />
  )
}

const gradientText = (light: string, dark: string) => (t: { palette: { mode: string } }) => ({
  background: t.palette.mode === 'dark' ? dark : light, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent',
})

/**
 * "DIOCESE OF KOTHAMANGALAM / CDMS / CENTRALIZED DATA MANAGEMENT SYSTEM / PARISH INFO", with the CDMS logo.
 * The sidebar version is compact: the name and "PARISH INFO" only.
 */
export function CdmsIdentity({ size }: { size: Size }) {
  const s = SIZES[size]
  const compact = size === 'sidebar'
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: compact ? 1.5 : { xs: 2, md: 3 }, minWidth: 0 }}>
      <CdmsLogo size={s.badge} />
      <Box sx={{ minWidth: 0 }}>
        {!compact && (
          <Typography component="div" sx={(t) => ({
            fontSize: s.diocese, fontWeight: 800, letterSpacing: '0.16em', lineHeight: 1.2, ...gradientText('linear-gradient(90deg,#f0792f,#c0392b)', 'linear-gradient(90deg,#ffa066,#ff7a66)')(t),
          })}>{IDENTITY.diocese}</Typography>
        )}
        <Typography component="div" sx={(t) => ({
          fontSize: s.name, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: compact ? 1 : 0.95, py: compact ? 0 : 0.25,
          // sidebar: the same deep navy as the full name on the dashboard; elsewhere the blue gradient
          ...(compact
            ? { color: t.palette.mode === 'dark' ? '#c9dbf7' : '#0b2a5b' }
            : {
                ...gradientText('linear-gradient(180deg,#3fa9ff 0%,#0b63d6 55%,#08358f 100%)', 'linear-gradient(180deg,#9bd0ff 0%,#4a98f5 55%,#2563d8 100%)')(t),
                filter: t.palette.mode === 'dark' ? 'drop-shadow(0 4px 10px rgba(74,152,245,0.35))' : 'drop-shadow(0 2px 0 rgba(255,255,255,0.95)) drop-shadow(0 6px 10px rgba(11,99,214,0.30))',
              }),
        })}>{IDENTITY.name}</Typography>
        {!compact && (
          <Typography component="div" sx={(t) => ({
            fontSize: { xs: s.full - 2.5, sm: s.full }, fontWeight: 800, letterSpacing: '0.05em', lineHeight: 1.25, ...gradientText('linear-gradient(180deg,#e0453a,#9a1b14)', 'linear-gradient(180deg,#ff9a8c,#ee5d4f)')(t),
          })}>{IDENTITY.full}</Typography>
        )}
        {compact ? (
          // Sidebar: the diocese under "CDMS" (instead of "PARISH INFO").
          <Typography component="div" noWrap sx={(t) => ({
            fontSize: 12.5, fontWeight: 700, letterSpacing: '0.02em', lineHeight: 1.2, mt: 0.4,
            color: t.palette.mode === 'dark' ? '#9fb0cc' : '#4a5a78',   // the dashboard's slate diocese line
          })}>Diocese of Kothamangalam</Typography>
        ) : (
          <Typography component="div" sx={(t) => ({
            fontFamily: SERIF, fontSize: compact ? s.product + 1.5 : s.product + 4, fontWeight: compact ? 700 : 600, letterSpacing: compact ? '0.2em' : '0.16em', lineHeight: 1.1, mt: compact ? 0.25 : 0.75,
            color: t.palette.mode === 'dark' ? '#e3b7b1' : '#b2605d',
          })}>{IDENTITY.product}</Typography>
        )}
      </Box>
    </Box>
  )
}

/**
 * The dashboard masthead, without a card around it: the CDMS logo on the left; on the right the full name of CDMS,
 * the diocese, and below them the parish name and place (from Parish settings).
 */
export function CdmsBanner({ parish, place, diocese }: { parish?: string | null; place?: string | null; diocese?: string | null }) {
  const dioceseText = diocese ? (/diocese/i.test(diocese) ? diocese : `Diocese of ${diocese}`) : 'Diocese of Kothamangalam'
  const parishLine = [parish, place].filter((x) => x && x.trim()).join(', ')
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: { xs: 2, md: 5 }, flexWrap: { xs: 'wrap', sm: 'nowrap' }, textAlign: { xs: 'center', sm: 'left' } }}>
      {/* the logo, with a softly breathing glow and rings rippling out behind it (index.css: .logo-halo) */}
      <Box className="logo-halo" sx={{ width: { xs: 170, md: 275 }, height: { xs: 170, md: 275 } }}>
        <span className="logo-glow" aria-hidden />
        <span className="logo-ring" aria-hidden />
        <span className="logo-ring" aria-hidden />
        <span className="logo-ring" aria-hidden />
        <Box component="img" src="/cdms-logo.png" alt="CDMS · Diocese of Kothamangalam"
          sx={{ position: 'relative', zIndex: 1, width: '100%', height: '100%', objectFit: 'contain', filter: 'drop-shadow(0 10px 18px rgba(11,63,158,0.28))' }} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        {/* the application's full name: small, wide-set capitals in deep navy */}
        <Typography component="h1" sx={(t) => ({
          fontWeight: 800, fontSize: { xs: 15, md: 23 }, lineHeight: 1.25, letterSpacing: { xs: '0.08em', md: '0.12em' },
          color: t.palette.mode === 'dark' ? '#c9dbf7' : '#0b2a5b',
        })}>{IDENTITY.full}</Typography>
        {/* a short gold rule */}
        <Box sx={{ width: 72, height: 2, borderRadius: 2, my: { xs: 1, md: 1.25 }, mx: { xs: 'auto', sm: 0 },
          background: 'linear-gradient(90deg, #d9962b, #f3c97a)' }} />
        <Typography sx={(t) => ({
          fontSize: { xs: 12.5, md: 16 }, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
          color: t.palette.mode === 'dark' ? '#9fb0cc' : '#4a5a78',
        })}>
          {dioceseText}
        </Typography>
        {parishLine && (
          <Typography sx={(t) => ({
            mt: { xs: 0.75, md: 1 }, fontFamily: SERIF, fontWeight: 700, fontSize: { xs: 24, md: 36 }, lineHeight: 1.1,
            color: t.palette.mode === 'dark' ? '#eef3fc' : '#0f2347',
          })}>
            {parishLine}
          </Typography>
        )}
      </Box>
    </Box>
  )
}
