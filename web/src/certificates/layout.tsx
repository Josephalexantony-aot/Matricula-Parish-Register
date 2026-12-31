import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import type { CertificateBundle, Rec } from './types'

// Shared A4 certificate layout (spec: docs/legacy/02-registers-certificates.md §4.2). The sheet always has explicit
// white paper and dark ink, whatever the app theme. Printed page margins come from the @page rule below.

const INK = '#111'
const SERIF = '"Times New Roman", Times, "Liberation Serif", "Nirmala UI", "Noto Sans Malayalam", "Noto Serif Malayalam", serif'
/** Font stack for Malayalam text. */
export const MALAYALAM = '"Nirmala UI", "Noto Sans Malayalam", "Noto Serif Malayalam", Kartika, sans-serif'

/** Page margins when printing (mm): top, right, bottom, left — legacy: 1 in left, 0.5 in elsewhere. */
const MARGIN = { top: 12, right: 13, bottom: 12, left: 22 }
/** Padding inside the border (mm). */
const FRAME_PAD = 6

// ---------------------------------------------------------------------------------------------- values

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Text value of a record field ('' when empty). */
export function v(r: Rec | null | undefined, key: string): string {
  const x = r?.[key]
  if (x === null || x === undefined) return ''
  return typeof x === 'string' ? x.trim() : String(x)
}

/**
 * Date as "dd Mon yyyy". Accepts ISO dates and the free-text "dd/mm/yyyy" / "dd-mm-yyyy" of the old registers;
 * placeholder dates (year 1000 / 0001) print blank; other free text is printed as it is.
 */
export function dt(value: unknown): string {
  if (value === null || value === undefined) return ''
  const s = String(value).trim()
  if (!s) return ''
  let y: number, m: number, d: number
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s)
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]]
  else if (dmy) [d, m, y] = [+dmy[1], +dmy[2], +dmy[3]]
  else return s
  if (y < 1800 || m < 1 || m > 12 || d < 1 || d > 31) return ''
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`
}

export const sexLabel = (g: unknown) => (g === 'M' ? 'Male' : g === 'F' ? 'Female' : '')
export const isFemale = (r: Rec | null | undefined) => r?.gender === 'F'

/** "Name (Baptismal name)" as the legacy certificates print a person. */
export function nameWithBaptismal(name: string, baptismal: string) {
  return baptismal && baptismal !== name ? `${name} (${baptismal})` : name
}

/** Malayalam text (rendered with a Malayalam font). */
export function Ml({ children }: { children: ReactNode }) {
  return children ? <span lang="ml" style={{ fontFamily: MALAYALAM }}>{children}</span> : null
}

// ---------------------------------------------------------------------------------------------- page

function Letterhead({ b }: { b: CertificateBundle }) {
  const p = b.parish
  // Blank space measured from the paper edge: minus the page margin and the frame's own padding.
  const top = Math.max(0, (p.letterheadTopMarginMm ?? 50) - MARGIN.top - (p.certificateBorder ? FRAME_PAD : 0))
  if (!p.printLetterhead) return <div style={{ height: `${top}mm` }} aria-hidden />
  const church = p.churchName || p.parishName
  const line2 = p.churchName && p.parishName && p.parishName !== p.churchName ? p.parishName : ''
  const line3 = [p.place, p.address].filter(Boolean).join(', ')
  const line4 = [p.forane && `Forane: ${p.forane}`, p.diocese && `Diocese: ${p.diocese}`].filter(Boolean).join('     ')
  return (
    <div style={{ textAlign: 'center', borderBottom: '1.5px solid #333', paddingBottom: '3mm', marginBottom: '2mm' }}>
      <div style={{ fontSize: '19pt', fontWeight: 700, letterSpacing: '0.5px' }}>{church}</div>
      {line2 && <div style={{ fontSize: '13pt' }}>{line2}</div>}
      {line3 && <div style={{ fontSize: '11pt' }}>{line3}</div>}
      {line4 && <div style={{ fontSize: '10.5pt' }}>{line4}</div>}
      {p.phone && <div style={{ fontSize: '10.5pt' }}>Phone: {p.phone}</div>}
    </div>
  )
}

/** "Date: dd Mon yyyy" | signed by; then (blank) | Seal | issued by (spec §4.2 rtf_end). */
function Footer({ b }: { b: CertificateBundle }) {
  const c = b.certificate
  const signer = c.signedBy || ''   // the name typed when issuing; nothing is filled in from Parish settings
  // date | seal | signature: the signature column is the widest, so most vicars' names stay on one line (long ones still wrap)
  const td: CSSProperties = { padding: '1mm 0', verticalAlign: 'top' }
  const cols = ['30%', '22%', '48%']
  return (
    <table className="cert-footer" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12pt', breakInside: 'avoid' }}>
      <tbody>
        <tr>
          <td style={{ ...td, width: cols[0] }}>Date: {dt(c.issueDate)}</td>
          <td style={{ ...td, width: cols[1] }} />
          {/* the signature block sits at the right; the name and "Vicar" under it are left-aligned within it */}
          <td style={{ ...td, width: cols[2], textAlign: 'left', paddingLeft: '6mm' }}>{signer}</td>
        </tr>
        <tr>
          <td style={td} />
          <td style={{ ...td, textAlign: 'center' }}>Seal</td>
          <td style={{ ...td, textAlign: 'left', paddingLeft: '6mm' }}>{c.issuedBy ?? ''}</td>
        </tr>
      </tbody>
    </table>
  )
}

/**
 * One certificate: letterhead (or blank top for pre-printed paper), title, certificate number, body and footer,
 * inside an optional border.
 */
/** Registers whose entries have a Remarks field; other certificates (members') carry their own remarks, typed when issuing. */
const REMARKS_IN_REGISTER = new Set(['baptisms', 'communions', 'confirmations', 'betrothals', 'marriages', 'deaths', 'transfers'])

/**
 * The Remarks line, on every certificate: from the register entry's Remarks, or (member certificates) the remarks typed
 * when issuing. Shown in the editor so that it can be filled in; printed only when there is a remark.
 */
function RemarksLine({ b }: { b: CertificateBundle }) {
  const src = b.type?.source ?? b.certificate.sourceModule ?? ''
  const value = REMARKS_IN_REGISTER.has(src) ? v(b.source, 'remarks') : (b.certificate.remarks ?? '')
  return <div className="cert-remarks" style={{ marginTop: '2mm' }}><Rows rows={[['Remarks', value]]} /></div>
}

export function Certificate({ b, title, boxedTitle, remarks = true, children }: { b: CertificateBundle; title: ReactNode; boxedTitle?: boolean; remarks?: boolean; children: ReactNode }) {
  const border = b.parish.certificateBorder
  return (
    <div
      className="certificate-sheet"
      style={{
        width: '210mm', minHeight: '297mm', margin: '0 auto', boxSizing: 'border-box', background: '#fff', color: INK,
        padding: `${MARGIN.top}mm ${MARGIN.right}mm ${MARGIN.bottom}mm ${MARGIN.left}mm`, fontFamily: SERIF, fontSize: '12pt',
        lineHeight: 1.35, boxShadow: '0 4px 24px rgba(0,0,0,.18)', colorScheme: 'light',
      }}
    >
      <style>{`
        @page { size: A4 portrait; margin: ${MARGIN.top}mm ${MARGIN.right}mm ${MARGIN.bottom}mm ${MARGIN.left}mm; }
        @media print {
          html, body { background: #fff !important; color: ${INK} !important; }
          .certificate-sheet { width: auto !important; min-height: 0 !important; padding: 0 !important; }
          .cert-frame { min-height: calc(297mm - ${MARGIN.top + MARGIN.bottom}mm - 1mm) !important; }
        }
        .certificate-sheet table td { color: ${INK}; }
      `}</style>
      <div
        className="cert-frame"
        style={{
          // a column filling the page (so a border, if chosen, frames the whole page)
          boxSizing: 'border-box', minHeight: `calc(297mm - ${MARGIN.top + MARGIN.bottom}mm)`, display: 'flex', flexDirection: 'column',
          ...(border ? { border: '3px double #222', padding: `${FRAME_PAD}mm 7mm` } : { padding: '0 1mm' }),
        }}
      >
        <Letterhead b={b} />
        <div style={{ textAlign: 'center', margin: '6mm 0 1mm' }}>
          <span style={{ fontSize: '17pt', fontWeight: 700, ...(boxedTitle ? { border: '1.5px solid #222', padding: '1mm 4mm', display: 'inline-block' } : {}) }}>
            {title}
          </span>
        </div>
        {/* not shown before the certificate is issued (preview, Athmasthithi book): it has no number yet */}
        {(b.certificate.legacyId ?? b.certificate.serialNo) ? (
          <div style={{ textAlign: 'center', fontSize: '10pt', marginBottom: '5mm' }}>Certificate No: {b.certificate.legacyId ?? b.certificate.serialNo}</div>
        ) : <div style={{ marginBottom: '5mm' }} />}
        {children}
        {remarks && <RemarksLine b={b} />}
        {/* the date, seal and signature follow the content (with room to sign), not pushed to the foot of the page */}
        <div style={{ paddingTop: '16mm', breakInside: 'avoid' }}><Footer b={b} /></div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------- body parts

export type Row = [label: ReactNode, value: ReactNode]

const labelCell: CSSProperties = { width: '72mm', padding: '0.9mm 2mm 0.9mm 0', verticalAlign: 'top' }
const colonCell: CSSProperties = { width: '4mm', padding: '0.9mm 0', verticalAlign: 'top' }
const valueCell: CSSProperties = { padding: '0.9mm 0', verticalAlign: 'top', whiteSpace: 'pre-line' }

/**
 * On the certificate's print page (after Save & issue / Issue, and on the printed sheet) only the lines that have a value
 * are shown. The editor and the Issue window show every line, so that empty ones can be clicked and filled in.
 */
export const HideEmptyRows = createContext(false)
const isEmpty = (x: ReactNode) => x === null || x === undefined || x === false || (typeof x === 'string' && x.trim() === '')

/** Borderless label / value rows. */
export function Rows({ rows: all }: { rows: Row[] }) {
  const hide = useContext(HideEmptyRows)
  const rows = hide ? all.filter(([, value]) => !isEmpty(value)) : all
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', breakInside: 'auto' }}>
      <tbody>
        {rows.map(([label, value], i) => (
          <tr key={i} style={{ breakInside: 'avoid' }}>
            <td style={labelCell}>{label}</td>
            <td style={colonCell}>:</td>
            <td style={valueCell}>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export type PartyRow = [label: ReactNode, groom: ReactNode, bride: ReactNode]

/**
 * Three-column table: label | BRIDEGROOM | BRIDE. A two-item row ([label, value]) is one detail for both (e.g. the date of
 * marriage) and spans the two columns, so such details can sit between the groom / bride lines in one aligned table.
 */
export function PartyTable({ rows: all }: { rows: (PartyRow | Row)[] }) {
  const hide = useContext(HideEmptyRows)
  const rows = hide ? all.filter((r) => (r.length === 2 ? !isEmpty(r[1]) : !isEmpty(r[1]) || !isEmpty(r[2]))) : all
  const cell: CSSProperties = { padding: '0.9mm 2mm 0.9mm 0', verticalAlign: 'top', whiteSpace: 'pre-line' }
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', margin: '2mm 0', tableLayout: 'fixed' }}>
      <colgroup><col style={{ width: '40%' }} /><col style={{ width: '30%' }} /><col style={{ width: '30%' }} /></colgroup>
      <thead>
        <tr>
          <th style={cell} />
          <th style={{ ...cell, textAlign: 'left', fontWeight: 700 }}>BRIDEGROOM</th>
          <th style={{ ...cell, textAlign: 'left', fontWeight: 700 }}>BRIDE</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} style={{ breakInside: 'avoid' }}>
            <td style={cell}>{r[0]}</td>
            {r.length === 2
              ? <td style={cell} colSpan={2}>{r[1]}</td>
              : <><td style={cell}>{r[1]}</td><td style={cell}>{r[2]}</td></>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function Para({ children, indent, center }: { children: ReactNode; indent?: boolean; center?: boolean }) {
  return (
    <p style={{ margin: '3mm 0', textAlign: center ? 'center' : 'justify', textIndent: indent ? '12mm' : undefined, lineHeight: 1.6 }}>
      {children}
    </p>
  )
}

/** "Certified that the above facts are the true copies of the entry in the … Register kept in the Church." */
export function Certified({ register }: { register?: string }) {
  return <Para>Certified that the above facts are the true copies of the entry in the {register ? `${register} ` : ''}Register kept in the Church.</Para>
}

export function Heading({ children, rule }: { children: ReactNode; rule?: boolean }) {
  return (
    <div style={{ fontWeight: 700, margin: '4mm 0 1.5mm', breakAfter: 'avoid', ...(rule ? { textDecoration: 'underline' } : {}) }}>
      {children}
    </div>
  )
}

export const Hr = () => <hr style={{ border: 0, borderTop: '1px solid #444', margin: '4mm 0' }} />
