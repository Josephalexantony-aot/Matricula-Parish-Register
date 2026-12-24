import { Certificate, Para, PartyTable, Rows, dt, v } from './layout'
import { pd, partyRows } from './couple'
import type { TemplateProps } from './types'

/** NOC FOR MARRIAGE - FORM C (spec §4.9, legacy cert 8). Source: betrothals. */
export default function NocMarriage({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="NOC FOR MARRIAGE - FORM C">
      <Para>There is no impediment known and no objection for celebration of marriage.</Para>
      <Rows rows={[['Registration No.', v(s, 'registrationNo')]]} />
      <PartyTable rows={partyRows(s, { dates: true, confirmation: (side) => pd(s, side, 'dateOfConfirmation') })} />
      <Rows
        rows={[
          ['Proposed Marriage Place', v(s, 'proposedMarriagePlace')],
          ['Proposed Marriage Date', dt(s.dateOfProposedMarriage)],
          ['Details of permission/dispensation if any', v(s, 'permissionDetails')],
          ['Remarks', v(s, 'remarks')],
        ]}
      />
    </Certificate>
  )
}
