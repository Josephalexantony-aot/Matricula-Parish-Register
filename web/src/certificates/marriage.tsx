import type { ReactNode } from 'react'
import { Certificate, Certified, PartyTable, Rows, dt, v, type PartyRow, type Row } from './layout'
import { pd, pv } from './couple'
import type { CertificateBundle, Rec, TemplateProps } from './types'

/**
 * Body shared by Form D and Form E. The confirmation dates come from the marriage entry; when one is empty, from the
 * linked parishioner (spec §4.10), as before.
 */
export function MarriageBody({ b, s }: { b: CertificateBundle; s: Rec }) {
  const confirmation = (side: 'groom' | 'bride') => dt(s[`${side}DateOfConfirmation`] || b.linked?.[`${side}ParishionerId`]?.confirmationDate)
  const communion = (side: 'groom' | 'bride') => dt(s[`${side}DateOfCommunion`] || b.linked?.[`${side}ParishionerId`]?.holyCommunionDate)
  const party = (label: string, cell: (side: 'groom' | 'bride') => ReactNode): PartyRow => [label, cell('groom'), cell('bride')]
  // one aligned table: the groom / bride lines with the marriage details between them, in the parish's order
  const rows: (PartyRow | Row)[] = [
    // Forms D and E are the same (Jan 2027): the couple's details first, then the marriage, witnesses, minister and remarks
    party('House Name', (x) => pv(s, x, 'houseName')),
    party('Baptismal Name', (x) => pv(s, x, 'baptismName')),
    party('Official Name', (x) => pv(s, x, 'civilName')),
    party('Name of Father', (x) => pv(s, x, 'fatherName')),
    party('Name of Mother', (x) => pv(s, x, 'motherName')),
    party('Parish', (x) => pv(s, x, 'parish')),
    party('Diocese', (x) => pv(s, x, 'diocese')),
    party('Date of Birth', (x) => pd(s, x, 'dateOfBirth')),
    party('Date of Baptism', (x) => pd(s, x, 'dateOfBaptism')),
    party('Date of Confirmation', confirmation),
    party('Date of Communion', communion),
    ['Date of Marriage', dt(s.dateOfMarriage)],
    ['Place of Marriage', v(s, 'placeOfMarriage')],
    ['Witnesses 1', v(s, 'witness1')],
    ['Witnesses 2', v(s, 'witness2')],
    ['Minister', v(s, 'blessedBy')],
    ['Remarks', v(s, 'remarks')],   // printed only when there is a remark
  ]
  return (
    <>
      <Rows rows={[['Registration No.', v(s, 'registrationNo')]]} />
      <PartyTable rows={rows} />
      <Certified register="Marriage" />
    </>
  )
}

/** CERTIFICATE OF MARRIAGE - FORM D (spec §4.10, legacy cert 9). Source: marriages. */
export default function Marriage({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF MARRIAGE - FORM D" remarks={false}>
      <MarriageBody b={b} s={s} />
    </Certificate>
  )
}
