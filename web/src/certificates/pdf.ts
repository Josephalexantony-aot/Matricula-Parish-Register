/**
 * Saves or shares a printed certificate as a PDF file (for e.g. WhatsApp). The sheet on screen is photographed at high
 * resolution and placed on A4 pages, cutting between lines so text is never split. The libraries are loaded only when needed.
 */

/** Letters, digits and dashes only, so the file name is safe on every system. Malayalam-only names fall back to the number. */
export function pdfFileName(typeName: string, serialNo: number | string, name: string): string {
  const clean = (s: string) => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-')
  return [clean(typeName), `No-${serialNo}`, clean(name).slice(0, 30)].filter(Boolean).join('-') + '.pdf'
}

const PAGE_MM = { w: 210, h: 297, top: 12, bottom: 12 }

export async function certificateToPdf(sheet: HTMLElement): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const rect = sheet.getBoundingClientRect()
  // Sharp for a single certificate; a little lighter for long ones (e.g. the family certificate) so the file stays small to send.
  const longDoc = rect.height > (rect.width * 297 / 210) * 3
  const SCALE = longDoc ? 1.5 : 2.2
  const QUALITY = longDoc ? 0.8 : 0.92
  const k = rect.width / PAGE_MM.w                                         // CSS pixels per millimetre of the sheet
  // Safe places to cut: the bottom edge of every table row and block inside the sheet.
  const stops = Array.from(sheet.querySelectorAll<HTMLElement>('tr, p, h1, h2, h3, div'))
    .map((e) => e.getBoundingClientRect().bottom - rect.top)
    .filter((y) => y > 0)
    .sort((a, b) => a - b)

  const canvas = await html2canvas(sheet, {
    scale: SCALE, backgroundColor: '#ffffff', useCORS: true, logging: false,
    onclone: (_doc, el) => { el.style.boxShadow = 'none'; el.style.margin = '0' },
  })

  const total = rect.height
  const cuts: number[] = [0]
  if (total > PAGE_MM.h * k + 2) {
    let at = 0
    while (total - at > 0.5) {
      const room = (at === 0 ? PAGE_MM.h - PAGE_MM.bottom : PAGE_MM.h - PAGE_MM.top - PAGE_MM.bottom) * k
      if (total - at <= room) { cuts.push(total); break }
      const limit = at + room
      const best = [...stops].reverse().find((y) => y <= limit && y > at + room * 0.5)
      at = best ?? limit
      cuts.push(at)
    }
  } else cuts.push(total)

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
  for (let i = 0; i < cuts.length - 1; i++) {
    const y0 = Math.round(cuts[i] * SCALE), y1 = Math.min(canvas.height, Math.round(cuts[i + 1] * SCALE))
    const slice = document.createElement('canvas')
    slice.width = canvas.width; slice.height = Math.max(1, y1 - y0)
    const ctx = slice.getContext('2d')!
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, slice.width, slice.height)
    ctx.drawImage(canvas, 0, y0, canvas.width, y1 - y0, 0, 0, canvas.width, y1 - y0)
    if (i > 0) pdf.addPage()
    const hMm = (slice.height / slice.width) * PAGE_MM.w
    pdf.addImage(slice.toDataURL('image/jpeg', QUALITY), 'JPEG', 0, i === 0 ? 0 : PAGE_MM.top, PAGE_MM.w, hMm)
  }
  return pdf.output('blob')
}

/** True when this browser can hand a PDF file to another app (WhatsApp, Mail…) through the system share sheet. */
export function canShareFiles(): boolean {
  try { return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }) } catch { return false }
}

export function savePdf(blob: Blob, fileName: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = fileName; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/** Opens the share sheet with the PDF. Returns false when the person closed it without choosing an app. */
export async function sharePdf(blob: Blob, fileName: string, title: string): Promise<boolean> {
  try {
    await navigator.share({ files: [new File([blob], fileName, { type: 'application/pdf' })], title })
    return true
  } catch (e) {
    if ((e as DOMException).name === 'AbortError') return false
    throw e
  }
}
