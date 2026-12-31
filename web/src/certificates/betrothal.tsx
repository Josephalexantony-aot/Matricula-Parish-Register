import { Certificate, Para, PartyTable, Rows, dt, v } from './layout'
import { partyRows } from './couple'
import type { TemplateProps } from './types'

/** CERTIFICATE OF BETROTHAL - FORM B (spec §4.8, legacy cert 7). Source: betrothals. */
export default function Betrothal({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF BETROTHAL - FORM B" remarks={false}>
      <Para>Certified that the following facts are the true copies of the entry in the Betrothal Register kept in the Church.</Para>
      <Rows rows={[['Registration No.', v(s, 'registrationNo')]]} />
      <PartyTable rows={partyRows(s, { dates: true })} />
      <Rows
        rows={[
          ['Date of Betrothal', dt(s.dateOfBetrothal)],
          ['Place of Betrothal', v(s, 'placeOfBetrothal')],
          ['Minister', v(s, 'minister')],
          ['Remarks', v(s, 'remarks')],   // right under the minister; printed only when there is a remark
          ['Witnesses 1', v(s, 'witness1')],
          ['Witnesses 2', v(s, 'witness2')],
          ['Date of Banns', [dt(s.bannsDate1), dt(s.bannsDate2), dt(s.bannsDate3)].filter(Boolean).join(', ')],
          ['Proposed Marriage Place', v(s, 'proposedMarriagePlace')],
          ['Proposed Marriage Date', dt(s.dateOfProposedMarriage)],
          ['Details of permission', v(s, 'permissionDetails')],
        ]}
      />
    </Certificate>
  )
}
