import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Box, Button, IconButton, Stack, Typography } from '@mui/material'
import { X } from 'lucide-react'
import { useAppearance } from '../appearance'

/**
 * Product tour: a guided walk through the menu and the top bar, shown the first time CDMS is opened on a computer (after
 * the opening animation) and again whenever "Product tour" is chosen in the sidebar. Each step spotlights one item
 * (found by its data-tour attribute) with a short card: Back / Next / Skip, ← → keys, Esc to close. Built into CDMS,
 * so it works without internet. Steps whose item is not on screen are skipped.
 */

interface Step { target?: string; title: string; body: string }

const STEPS: Step[] = [
  { title: 'Welcome to CDMS', body: 'A short tour of the menu and the main buttons. It takes about a minute. Use Next and Back (or the arrow keys); Skip closes it at any time.' },
  { target: 'brand', title: 'Your parish', body: 'The CDMS logo and your parish name. Click here to shrink the menu to icons only, and again to bring it back.' },
  { target: 'nav:/', title: 'Home', body: 'The dashboard: today’s birthdays and anniversaries, the main figures and shortcuts.' },
  { target: 'nav:/m/wards', title: 'Wards', body: 'The parish wards. Click a ward to see its own page with families, members, age groups and sacraments at a glance.' },
  { target: 'nav:/families', title: 'Families', body: 'Every family (Athmasthithi). Add a new family, see its members, print family lists by ward and issue the Aalmasthithi certificate.' },
  { target: 'nav:/parishioners', title: 'Members', body: 'All members. A member’s page shows their details, their register entries and every certificate that can be issued to them.' },
  { target: 'nav:/m/religiousMembers', title: 'Religious members', body: 'Priests, sisters and brothers from the parish.' },
  { target: 'nav:/registers', title: 'Registers', body: 'Baptism, Holy Communion, Confirmation, Betrothal, Marriage, Death and Family Tomb. Entries are typed in next to the certificate, which fills in as you type.' },
  { target: 'nav:/certificates', title: 'Certificate Center', body: 'Issue any certificate, and find and reprint certificates issued earlier. Issuing the same certificate again updates it and keeps its history.' },
  { target: 'nav:/reports', title: 'Reports', body: 'Figures and charts for the parish, and how complete the records are.' },
  { target: 'nav:/calendar', title: 'Parish Today', body: 'Birthdays and anniversaries for any dates or month, with a printable list.' },
  { target: 'nav:/settings', title: 'Parish Settings', body: 'The parish’s name, place, diocese and contact details, and the certificate border. Fill these in first.' },
  { target: 'nav:/attention', title: 'Needs attention', body: 'Things in the records that can be put right — repeated names, missing dates, families without a head — each with a one-click Fix.' },
  { target: 'back', title: 'Back', body: 'Returns to the page you were on before.' },
  { target: 'search', title: 'Search', body: 'Find a family, member or register entry by name or number. Ctrl + K jumps here from anywhere.' },
  { target: 'bell', title: 'Today', body: 'Today’s birthdays and anniversaries at a glance.' },
  { target: 'appearance', title: 'Look and feel', body: 'Colour theme, grayscale, the dashboard heading, and the Animations switch (turn it off on slower computers).' },
  { target: 'backup', title: 'Download Backup', body: 'Downloads a copy of all the records as they are now. Keep it on a USB drive or another computer, every week.' },
  { target: 'mode', title: 'Light and dark', body: 'Switches between the light and the dark theme.' },
  { target: 'tour', title: 'Take the tour again', body: 'This tour is always here. That’s it — you’re ready to use CDMS.' },
]

const DONE_KEY = 'cdms.tourDone'
export const startTour = () => window.dispatchEvent(new Event('cdms-start-tour'))

const find = (t?: string) => (t ? document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(t)}"]`) : null)
const visible = (el: HTMLElement | null) => !!el && el.getClientRects().length > 0

export function ProductTour() {
  const { motion } = useAppearance()
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const [dir, setDir] = useState<1 | -1>(1)   // skipping an item that is not on screen follows the direction of travel
  const [rect, setRect] = useState<DOMRect | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    try { localStorage.setItem(DONE_KEY, '1') } catch { /* private mode */ }
  }, [])

  // started from the sidebar…
  useEffect(() => {
    const go = () => { setDir(1); setI(0); setOpen(true) }
    window.addEventListener('cdms-start-tour', go)
    return () => window.removeEventListener('cdms-start-tour', go)
  }, [])
  // …and once, the first time CDMS is opened on this computer (after the opening animation)
  useEffect(() => {
    try { if (localStorage.getItem(DONE_KEY)) return } catch { return }
    let t = 0
    const go = () => { window.clearTimeout(t); t = window.setTimeout(() => { setI(0); setOpen(true) }, 700) }
    if (document.querySelector('[data-splash]')) {
      window.addEventListener('cdms-splash-done', go, { once: true })
      t = window.setTimeout(go, 9000)   // in case the animation never reports back
    } else go()
    return () => { window.clearTimeout(t); window.removeEventListener('cdms-splash-done', go) }
  }, [])

  // the step's item: skip steps whose item is not on screen (e.g. Download Backup on a narrow window)
  const step = STEPS[i]
  useLayoutEffect(() => {
    if (!open) return
    const el = find(step.target)
    if (step.target && !visible(el)) {
      if (dir === 1) { if (i < STEPS.length - 1) setI(i + 1); else close() } else setI(Math.max(0, i - 1))
      return
    }
    el?.scrollIntoView({ block: 'nearest', behavior: motion ? 'smooth' : 'auto' })
    const measure = () => setRect(el ? el.getBoundingClientRect() : null)
    measure()
    const t = window.setTimeout(measure, 350)   // after a smooth scroll
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { window.clearTimeout(t); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [open, i, dir, step.target, motion, close])

  const next = useCallback(() => { setDir(1); if (i < STEPS.length - 1) setI(i + 1); else close() }, [i, close])
  const back = useCallback(() => { setDir(-1); setI((x) => Math.max(0, x - 1)) }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next() }
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, next, back, close])

  if (!open) return null

  // where the card goes: beside a sidebar item, under a top-bar item, centred for the welcome
  const W = 340, PAD = 8, GAP = 14
  const r = step.target ? rect : null
  let cardPos: { left: number; top: number }
  if (!r) cardPos = { left: window.innerWidth / 2 - W / 2, top: window.innerHeight / 2 - 110 }
  else if (r.left < window.innerWidth / 3 && r.width < window.innerWidth / 3) cardPos = { left: r.right + GAP + PAD, top: r.top + r.height / 2 - 80 }
  else cardPos = { left: r.left + r.width / 2 - W / 2, top: r.bottom + GAP + PAD }
  cardPos.left = Math.max(12, Math.min(cardPos.left, window.innerWidth - W - 12))
  cardPos.top = Math.max(12, Math.min(cardPos.top, window.innerHeight - 230))
  const ease = motion ? 'all .3s ease' : 'none'

  return createPortal(
    <Box className="no-print" sx={{ position: 'fixed', inset: 0, zIndex: 2100 }} role="dialog" aria-modal="true" aria-label={`Product tour: ${step.title}`}>
      {/* the dim layer with a spotlight cut out round the item (clicks outside do nothing, so the tour isn't lost by accident) */}
      {r ? (
        <Box sx={{
          position: 'fixed', left: r.left - PAD, top: r.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2,
          borderRadius: '16px', boxShadow: '0 0 0 9999px rgba(10, 20, 45, 0.58), 0 0 0 3px rgb(var(--accent-rgb)), 0 0 24px 6px rgba(var(--accent-rgb),0.55)',
          transition: ease, pointerEvents: 'none',
        }} />
      ) : <Box sx={{ position: 'fixed', inset: 0, bgcolor: 'rgba(10, 20, 45, 0.58)' }} />}
      <Box sx={{ position: 'fixed', inset: 0 }} />

      {/* the card */}
      <Box sx={(t) => ({
        position: 'fixed', left: cardPos.left, top: cardPos.top, width: W, p: 2.25, borderRadius: '18px', transition: ease,
        bgcolor: t.palette.mode === 'dark' ? '#1b2235' : '#fff', color: 'text.primary',
        boxShadow: '0 24px 60px -20px rgba(0,0,0,0.55)', border: '1px solid rgba(var(--accent-rgb),0.35)',
      })}>
        <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ color: 'rgb(var(--accent-rgb))', fontWeight: 700, letterSpacing: '0.06em' }}>
              {i + 1} OF {STEPS.length}
            </Typography>
            <Typography sx={{ fontWeight: 800, fontSize: 17, lineHeight: 1.25, mt: 0.25 }}>{step.title}</Typography>
          </Box>
          <IconButton size="small" aria-label="Close the tour" onClick={close} sx={{ mt: -0.5, mr: -0.5 }}><X size={17} /></IconButton>
        </Stack>
        <Typography variant="body2" sx={{ mt: 1, lineHeight: 1.55, color: 'text.secondary' }}>{step.body}</Typography>
        {/* progress */}
        <Box sx={{ display: 'flex', gap: '4px', mt: 1.75 }}>
          {STEPS.map((_, k) => (
            <Box key={k} sx={{ flex: 1, height: 4, borderRadius: 2, bgcolor: k <= i ? 'rgb(var(--accent-rgb))' : 'rgba(120,120,150,0.22)', transition: ease }} />
          ))}
        </Box>
        <Stack direction="row" spacing={1} sx={{ mt: 1.75, alignItems: 'center' }}>
          <Button size="small" onClick={close} sx={{ color: 'text.secondary' }}>Skip tour</Button>
          <Box sx={{ flex: 1 }} />
          {i > 0 && <Button size="small" variant="outlined" onClick={back}>Back</Button>}
          <Button size="small" variant="contained" onClick={next} autoFocus>{i === STEPS.length - 1 ? 'Finish' : i === 0 ? 'Start' : 'Next'}</Button>
        </Stack>
      </Box>
    </Box>,
    document.body,
  )
}
