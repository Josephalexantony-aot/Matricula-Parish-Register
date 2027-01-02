import { Certificate, Para, PartyTable, Rows, dt, v } from './layout'
import { coupleRows, pd, pv } from './couple'
import type { TemplateProps } from './types'

/** CERTIFICATE OF BETROTHAL - FORM B (spec §4.8, legacy cert 7). Source: betrothals. Order as the parish asked (Jan 2027). */
export default function Betrothal({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF BETROTHAL - FORM B" remarks={false}>
      <Para>Certified that the following facts are the true copies of the entry in the Betrothal Register kept in the Church.</Para>
      <Rows rows={[['Registration No.', v(s, 'registrationNo')]]} />
      <PartyTable rows={coupleRows([
        ['House Name', (x) => pv(s, x, 'houseName')],
        ['Baptismal Name', (x) => pv(s, x, 'baptismName')],
        ['Official Name', (x) => pv(s, x, 'civilName')],
        ['Name of Father', (x) => pv(s, x, 'fatherName')],
        ['Name of Mother', (x) => pv(s, x, 'motherName')],
        ['Parish', (x) => pv(s, x, 'parish')],
        ['Diocese', (x) => pv(s, x, 'diocese')],
        ['Date of Birth', (x) => pd(s, x, 'dateOfBirth')],
        ['Date of Baptism', (x) => pd(s, x, 'dateOfBaptism')],
        ['Date of Confirmation', (x) => pd(s, x, 'dateOfConfirmation')],
        ['Date of Communion', (x) => pd(s, x, 'dateOfCommunion')],
      ])} />
      <Rows
        rows={[
          ['Date of Betrothal', dt(s.dateOfBetrothal)],
          ['Place of Betrothal', v(s, 'placeOfBetrothal')],
          ['Witnesses 1', v(s, 'witness1')],
          ['Witnesses 2', v(s, 'witness2')],
          ['Date of Banns', [dt(s.bannsDate1), dt(s.bannsDate2), dt(s.bannsDate3)].filter(Boolean).join(', ')],
          ['Minister', v(s, 'minister')],
          ['Remarks', v(s, 'remarks')],   // right under the minister; printed only when there is a remark
        ]}
      />
    </Certificate>
  )
}
