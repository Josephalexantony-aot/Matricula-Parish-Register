import { Certificate, Para, Rows, dt, sexLabel, v } from './layout'
import { pd, pv, type Side } from './couple'
import type { TemplateProps } from './types'

/** NOC FOR BETROTHAL - FORM A (spec §4.7, legacy cert 6 = man / 60 = woman). Source: betrothals; party chosen at issue. */
export default function NocBetrothal({ b, s }: TemplateProps) {
  const side: Side = b.certificate.party === 'Bride' ? 'bride' : 'groom'
  return (
    <Certificate b={b} title="NOC FOR BETROTHAL - FORM A" remarks={false}>
      <Para indent>
        There is no objection in admitting the following person for betrothal. Kindly inform the betrothal details and dates of banns
      </Para>
      {/* data-party: clicking a line finds the field of this party (groom or bride) */}
      <div data-party={side}>
        <Rows
          rows={[
            ['Registration No.', v(s, 'registrationNo')],
            ['Family Name', pv(s, side, 'houseName')],
            ['Baptismal Name', pv(s, side, 'baptismName')],
            ['Civil Name', pv(s, side, 'civilName')],
            ['Gender', sexLabel(s[`${side}Gender`])],
            ['Name of Father', pv(s, side, 'fatherName')],
            ['Name of Mother', pv(s, side, 'motherName')],
            ['Parish', pv(s, side, 'parish')],
            ['Diocese', pv(s, side, 'diocese')],
            ['Date of Birth', pd(s, side, 'dateOfBirth')],
            ['Date of Baptism', pd(s, side, 'dateOfBaptism')],
            ['Date of Confirmation', pd(s, side, 'dateOfConfirmation')],
            ['Date of Communion', pd(s, side, 'dateOfCommunion')],
            ['Proposed Date of Betrothal', dt(s.dateOfBetrothal)],
            ['Proposed Place of Betrothal', v(s, 'placeOfBetrothal')],
            ['Remarks', v(s, 'remarks')],   // printed only when there is a remark
          ]}
        />
      </div>
    </Certificate>
  )
}
