import { useEffect, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { useAppearance } from '../appearance'

const PLAY_MS = 3600      // the animation (30 frames at 120 ms; it plays once)
const HOLD_MS = 1200      // the last frame (the ribbons wrapped tight round the shield) stays a moment
const FADE_MS = 900
const SEEN = 'cdms.splash'

/**
 * Opening animation: a glow that grows into the shield, and ribbons that sweep in and wrap tight round it, played once when the application is opened in a browser tab
 * (not again on refreshes in that tab), then faded out. A click skips it. Not shown with Windows' "reduce motion", nor when
 * Animations is switched off in the colour-theme menu.
 */
export function Splash() {
  const { motion } = useAppearance()
  const [stage, setStage] = useState<'play' | 'fade' | 'done'>(() => {
    try {
      if (sessionStorage.getItem(SEEN)) return 'done'
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'done'
    } catch { return 'done' }
    return 'play'
  })
  useEffect(() => {
    if (stage !== 'play') return
    try { sessionStorage.setItem(SEEN, '1') } catch { /* private mode: it may show again next time */ }
    const t = window.setTimeout(() => setStage('fade'), PLAY_MS + HOLD_MS)
    return () => window.clearTimeout(t)
  }, [stage])
  useEffect(() => {
    if (stage !== 'fade') return
    const t = window.setTimeout(() => setStage('done'), FADE_MS)
    return () => window.clearTimeout(t)
  }, [stage])
  // the product tour waits for this on the first visit
  useEffect(() => { if (stage === 'done') window.dispatchEvent(new Event('cdms-splash-done')) }, [stage])
  if (stage === 'done' || !motion) return null

  return (
    <Box data-splash onClick={() => setStage('fade')} role="presentation" title="Click to skip" sx={{
      position: 'fixed', inset: 0, zIndex: 2000, display: 'grid', placeItems: 'center', cursor: 'pointer',
      // white, like the animation's own background (its edges fade to white too, so no border shows)
      background: '#ffffff',
      opacity: stage === 'fade' ? 0 : 1, transition: `opacity ${FADE_MS}ms ease`,
    }}>
      {/* animated WebP (840x720, full colour), shown at a modest size so it stays clear; a fresh query each time so the
          play-once animation starts from the beginning */}
      <Box component="img" src={`/splash.webp?t=${Date.now()}`} alt="CDMS" sx={{
        height: 'min(62vh, 560px)', width: 'auto', aspectRatio: '7 / 6', userSelect: 'none', pointerEvents: 'none',
      }} />
      <Typography sx={{ position: 'absolute', bottom: 22, fontSize: 12, color: 'rgba(15,40,90,0.4)', letterSpacing: '0.08em' }}>
        CDMS · Click to skip
      </Typography>
    </Box>
  )
}
