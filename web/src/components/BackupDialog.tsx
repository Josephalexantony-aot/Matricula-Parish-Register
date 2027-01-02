import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, type Settings } from '../api'
import { Alert, Badge, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Tooltip, Typography } from '@mui/material'
import { BellRing, DatabaseBackup, Download, Mail, MessageCircle } from 'lucide-react'
import { fmtDate } from '../format'

/** Who the backups are sent to. */
export const CDMS_ADMIN = {
  name: 'Fr. Sijo Kochumundanmalayil',
  email: 'sijoachanippolvarum@gmail.com',
  whatsapp: '9947005704',
}

/**
 * The monthly reminder: from the last day of each month until a backup is downloaded.
 * For testing the reminder shows always; set REMINDER_ALWAYS to false to use the month-end rule.
 */
const REMINDER_ALWAYS = true
const LAST_KEY = 'cdms.lastBackupAt'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** The most recent month-end that has come (today if today is the last day of the month). */
function lastMonthEnd(today = new Date()): string {
  const endThis = new Date(today.getFullYear(), today.getMonth() + 1, 0)
  return iso(today.getDate() === endThis.getDate() ? endThis : new Date(today.getFullYear(), today.getMonth(), 0))
}
export function backupReminderDue(): boolean {
  if (REMINDER_ALWAYS) return true
  const last = localStorage.getItem(LAST_KEY)   // yyyy-mm-dd of the last download on this computer
  return !last || last < lastMonthEnd()
}

/** The top bar's Download Backup button: opens the backup window; a badge while the monthly reminder is due. */
export function BackupButton({ sx, icon }: { sx: object; icon: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [due, setDue] = useState(backupReminderDue)
  return (
    <>
      <Tooltip title={due ? 'Reminder: take this month’s backup and send it to the CDMS admin' : 'Take a backup and send it to the CDMS admin'}>
        <Badge color="error" overlap="rectangular" invisible={!due} badgeContent={<BellRing size={12} />}
          sx={{ display: { xs: 'none', md: 'inline-flex' }, '& .MuiBadge-badge': { px: 0.5, minWidth: 22, height: 22, borderRadius: '11px', top: 4, right: 6, boxShadow: '0 0 0 2px #fff' } }}>
          <Button onClick={() => setOpen(true)} className="cta-wave" data-tour="backup" sx={sx}>
            {icon}
            Download Backup
          </Button>
        </Badge>
      </Tooltip>
      <BackupDialog open={open} due={due} onClose={() => setOpen(false)} onDownloaded={() => setDue(backupReminderDue())} />
    </>
  )
}

function BackupDialog({ open, due, onClose, onDownloaded }: { open: boolean; due: boolean; onClose: () => void; onDownloaded: () => void }) {
  const last = localStorage.getItem(LAST_KEY)
  const download = () => {
    const a = document.createElement('a')
    a.href = '/api/backup/download'
    a.download = ''
    document.body.appendChild(a); a.click(); a.remove()
    localStorage.setItem(LAST_KEY, iso(new Date()))
    onDownloaded()
  }
  // the parish, so the admin knows whose backup it is: "St. Sebastian's Church, Purappuzha (Parish ID 103)"
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const p = settings.data
  const place = p?.place || p?.parishName
  const parish = [p?.churchName, place].filter(Boolean).join(', ') + (p?.legacyParishId ? ` (Parish ID ${p.legacyParishId})` : '') + (p?.diocese ? `, Diocese of ${p.diocese}` : '')
  const today = fmtDate(new Date().toISOString().slice(0, 10))
  const text = `CDMS backup of ${parish || 'our parish'}, ${today}. The backup file is attached.`
  const wa = `https://wa.me/91${CDMS_ADMIN.whatsapp}?text=${encodeURIComponent(text)}`
  // Gmail in the browser (not the computer's mail program)
  const mail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CDMS_ADMIN.email)}&su=${encodeURIComponent(`CDMS backup - ${[p?.churchName, place].filter(Boolean).join(', ') || 'parish'} - ${today}`)}&body=${encodeURIComponent(`Dear Father,\n\nPlease find attached the CDMS backup of ${parish || 'our parish'}, taken on ${today}.\n\nThank you.`)}`
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><DatabaseBackup size={20} /> Backup</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {due && (
            <Alert severity="warning" icon={<BellRing size={20} />}>
              <b>Monthly reminder:</b> take this month’s backup and send it to the CDMS admin.
            </Alert>
          )}
          <Typography>Take the backup and send it by <b>email</b> or <b>WhatsApp</b> to the CDMS admin.</Typography>
          <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(var(--accent-rgb), 0.07)', border: '1px solid rgba(var(--accent-rgb), 0.25)' }}>
            <Typography variant="overline" color="text.secondary">Admin details</Typography>
            <Typography sx={{ fontWeight: 700 }}>{CDMS_ADMIN.name}</Typography>
            <Stack spacing={0.5} sx={{ mt: 0.75 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Mail size={16} /><Typography variant="body2">Email: <Link href={mail} target="_blank" rel="noreferrer">{CDMS_ADMIN.email}</Link></Typography>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <MessageCircle size={16} /><Typography variant="body2">WhatsApp: <Link href={wa} target="_blank" rel="noreferrer">{CDMS_ADMIN.whatsapp}</Link></Typography>
              </Stack>
            </Stack>
          </Box>
          <Typography variant="body2" color="text.secondary">
            1. Click <b>Download backup</b>. 2. Open Gmail or WhatsApp and attach the downloaded file (in the Downloads folder).
            {last ? ` Last backup from this computer: ${fmtDate(last)}.` : ''}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={onClose}>Close</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="outlined" startIcon={<Mail size={16} />} href={mail} target="_blank" rel="noreferrer">Gmail</Button>
        <Button variant="outlined" startIcon={<MessageCircle size={16} />} href={wa} target="_blank" rel="noreferrer">WhatsApp</Button>
        <Button variant="contained" startIcon={<Download size={16} />} onClick={download}>Download backup</Button>
      </DialogActions>
    </Dialog>
  )
}
