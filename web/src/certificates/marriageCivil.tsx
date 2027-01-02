import { Certificate, Certified, PartyTable, Rows, dt, v } from './layout'
import { partyRows } from './couple'
import type { TemplateProps } from './types'

/** CERTIFICATE OF MARRIAGE for civil purposes (spec §4.12, legacy cert 90): no dates of birth/baptism. Source: marriages. */
export default function MarriageCivil({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF MARRIAGE" remarks={false}>
      <Rows rows={[['Registration No.', v(s, 'registrationNo')]]} />
      <PartyTable rows={partyRows(s, { dates: false })} />
      <Rows
        rows={[
          ['Date of Marriage', dt(s.dateOfMarriage)],
          ['Place of Marriage', v(s, 'placeOfMarriage')],
          ['Witnesses 1', v(s, 'witness1')],
          ['Witnesses 2', v(s, 'witness2')],
          ['Minister', v(s, 'blessedBy')],
          ['Remarks', v(s, 'remarks')],   // right under the minister; printed only when there is a remark
        ]}
      />
      <Certified register="Marriage" />
    </Certificate>
  )
}
