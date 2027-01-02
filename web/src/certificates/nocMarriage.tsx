import { Certificate, Para, PartyTable, Rows, dt, v } from './layout'
import { coupleRows, pd, pv } from './couple'
import type { TemplateProps } from './types'

/** NOC FOR MARRIAGE - FORM C (spec §4.9, legacy cert 8). Source: betrothals. Order as the parish asked (Jan 2027). */
export default function NocMarriage({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="NOC FOR MARRIAGE - FORM C" remarks={false}>
      <Para>There is no impediment known and no objection for celebration of marriage.</Para>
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
          ['Proposed Marriage Place', v(s, 'proposedMarriagePlace')],
          ['Proposed Marriage Date', dt(s.dateOfProposedMarriage)],
          ['Remarks', v(s, 'remarks')],   // printed only when there is a remark
        ]}
      />
    </Certificate>
  )
}
