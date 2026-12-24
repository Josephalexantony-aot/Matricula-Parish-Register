import { Certificate, Para, Rows, dt, v } from './layout'
import { pd, pv, type Side } from './couple'
import type { TemplateProps } from './types'

/** NOC FOR BETROTHAL - FORM A (spec §4.7, legacy cert 6 = man / 60 = woman). Source: betrothals; party chosen at issue. */
export default function NocBetrothal({ b, s }: TemplateProps) {
  const side: Side = b.certificate.party === 'Bride' ? 'bride' : 'groom'
  return (
    <Certificate b={b} title="NOC FOR BETROTHAL - FORM A">
      <Para indent>
        There is no objection in admitting the following person for betrothal. Kindly inform the betrothal details and dates of banns
      </Para>
      <Rows
        rows={[
          ['Registration No', v(s, 'registrationNo')],
          ['Family Name', pv(s, side, 'houseName')],
          ['Baptismal Name', pv(s, side, 'baptismName')],
          ['Civil Name', pv(s, side, 'civilName')],
          ['Male / Female', side === 'groom' ? 'Male' : 'Female'],
          ['Name of Father', pv(s, side, 'fatherName')],
          ['Name of Mother', pv(s, side, 'motherName')],
          ['Parish', pv(s, side, 'parish')],
          ['Diocese', pv(s, side, 'diocese')],
          ['Date of Birth', pd(s, side, 'dateOfBirth')],
          ['Date of Baptism', pd(s, side, 'dateOfBaptism')],
          ['Confirmation Date', pd(s, side, 'dateOfConfirmation')],
          ['Proposed Date of Betrothal', dt(s.dateOfBetrothal)],
          ['Place of Betrothal', v(s, 'placeOfBetrothal')],
          ['Dispensation/Permission if any', v(s, 'permissionDetails')],
          ['Remarks', v(s, 'remarks')],
        ]}
      />
    </Certificate>
  )
}
