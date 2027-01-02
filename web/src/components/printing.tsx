import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * Print pages stay light: the copy sent to the printer is only drawn while the browser prints (the Print button or
 * Ctrl+P), and the on-screen preview shows the first PREVIEW_ROWS rows. Drawing a list of thousands twice, and again on
 * every click, is what made the print pages slow.
 */
export const PREVIEW_ROWS = 200

/** True while the browser is printing; the print copy is drawn just before the page is captured. */
export function usePrinting() {
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    const on = () => flushSync(() => setPrinting(true))
    const off = () => setPrinting(false)
    window.addEventListener('beforeprint', on)
    window.addEventListener('afterprint', off)
    return () => { window.removeEventListener('beforeprint', on); window.removeEventListener('afterprint', off) }
  }, [])
  return printing
}

/** The first rows of a long list, for the preview. */
export const previewOf = <T,>(rows: T[]) => (rows.length > PREVIEW_ROWS ? rows.slice(0, PREVIEW_ROWS) : rows)

/** Under a cut-short preview: says that every row is printed. */
export function PreviewNote({ total }: { total: number }) {
  if (total <= PREVIEW_ROWS) return null
  return (
    <div style={{ marginTop: '4mm', padding: '2.5mm 3mm', border: '1px dashed #8a94a6', borderRadius: 6, background: '#f4f6fa',
      color: '#334', fontSize: '10pt', textAlign: 'center' }}>
      The preview shows the first {PREVIEW_ROWS.toLocaleString()} of {total.toLocaleString()} rows. All {total.toLocaleString()} are printed.
    </div>
  )
}
