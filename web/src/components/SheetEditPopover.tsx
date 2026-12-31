import { useEffect, useRef, type ReactNode } from 'react'
import { Box, Button, Popover, Stack, Typography } from '@mui/material'
import { Pencil } from 'lucide-react'

/**
 * The small editor that opens on the certificate, at the line that was clicked: the field(s) behind that line with their
 * usual inputs (text, calendar, pick-list). Enter or Done keeps the change, Esc or Cancel puts the old value back.
 * The certificate behind it updates as you type.
 */
export function SheetEditPopover({ anchor, title, onDone, onCancel, children }: {
  anchor: HTMLElement | null; title?: string; onDone: () => void; onCancel: () => void; children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  // put the cursor in the first box as soon as the editor opens
  useEffect(() => {
    if (!anchor) return
    const t = window.setTimeout(() => box.current?.querySelector<HTMLElement>('input:not([type=hidden]), textarea, [role="combobox"]')?.focus(), 80)
    return () => window.clearTimeout(t)
  }, [anchor])
  return (
    <Popover open={!!anchor} anchorEl={anchor} disableRestoreFocus
      onClose={(_, reason) => (reason === 'escapeKeyDown' ? onCancel() : onDone())}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{ paper: { sx: { p: 2, width: 400, maxWidth: 'calc(100vw - 32px)', borderRadius: '14px', border: '1px solid rgba(var(--accent-rgb),0.35)', boxShadow: '0 18px 50px -12px rgba(var(--accent-rgb),0.45)' } } }}>
      <Box ref={box} onKeyDown={(e) => {
        // Enter keeps the change (not in a multi-line box, and not while a pick-list is choosing an option)
        if (e.key === 'Enter' && !e.defaultPrevented && !(e.target as HTMLElement).closest('textarea')) { e.preventDefault(); onDone() }
      }}>
        <Typography variant="overline" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, lineHeight: 1.6, mb: 1 }}>
          <Pencil size={13} /> {title ?? 'Edit this line'}
        </Typography>
        <Stack spacing={1.5}>{children}</Stack>
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mt: 1.75 }}>
          <Button size="small" onClick={onCancel}>Cancel</Button>
          <Button size="small" variant="contained" onClick={onDone}>Done</Button>
        </Stack>
      </Box>
    </Popover>
  )
}
