import { Certificate, Certified, PartyTable, Rows, dt, v, type Row } from './layout'
import { partyRows } from './couple'
import type { CertificateBundle, Rec, TemplateProps } from './types'

/**
 * Body shared by Form D and Form E. The confirmation dates come from the marriage entry; when one is empty, from the
 * linked parishioner (spec §4.10), as before.
 */
export function MarriageBody({ b, s, remarks }: { b: CertificateBundle; s: Rec; remarks: boolean }) {
  const confirmation = (side: 'groom' | 'bride') => dt(s[`${side}DateOfConfirmation`] || b.linked?.[`${side}ParishionerId`]?.confirmationDate)
  const rows: Row[] = [
    ['Date of Marriage', dt(s.dateOfMarriage)],
    ['Place of Marriage', v(s, 'placeOfMarriage')],
    ['Minister', v(s, 'blessedBy')],
    ['Witnesses 1', v(s, 'witness1')],
    ['Witnesses 2', v(s, 'witness2')],
  ]
  if (remarks) rows.push(['Remarks', v(s, 'remarks')])
  return (
    <>
      <Rows rows={[['Registration No.', v(s, 'registrationNo')]]} />
      <PartyTable rows={partyRows(s, { dates: true, confirmation })} />
      <Rows rows={rows} />
      <Certified register="Marriage" />
    </>
  )
}

/** CERTIFICATE OF MARRIAGE - FORM D (spec §4.10, legacy cert 9). Source: marriages. */
export default function Marriage({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF MARRIAGE - FORM D">
      <MarriageBody b={b} s={s} remarks />
    </Certificate>
  )
}
