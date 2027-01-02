import { Certificate, Certified, Rows, dt, sexLabel, v } from './layout'
import type { TemplateProps } from './types'

/** CERTIFICATE OF CONFIRMATION (spec §4.5, legacy cert 4; bordered title). Source: confirmations. */
export default function Confirmation({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF CONFIRMATION" boxedTitle remarks={false}>
      <Rows
        rows={[
          ['Registration No.', v(s, 'registrationNo')],
          ['Family Name', v(s, 'houseName')],
          ['Baptismal Name', v(s, 'baptismName')],
          ['Civil Name', v(s, 'civilName')],
          ['Male / Female', sexLabel(s.gender)],
          ['Name of Father', v(s, 'fatherName')],
          ['Name of Mother', v(s, 'motherName')],
          ['Parish', v(s, 'parish')],
          ['Diocese', v(s, 'diocese')],
          ['Date of Birth', dt(s.dateOfBirth)],
          ['Place of Birth', v(s, 'placeOfBirth')],
          ['Date of Baptism', dt(s.dateOfBaptism)],
          ['Place of Baptism', v(s, 'placeOfBaptism')],
          ['Date of Confirmation', dt(s.dateOfConfirmation)],
          ['Place of Confirmation', v(s, 'placeOfConfirmation')],
          // one line, as in the old register (an entry made with separate godfather and godmother prints them joined)
          ['Godfather / Godmother', v(s, 'godparent') || [v(s, 'godfather'), v(s, 'godmother')].filter(Boolean).join('; ')],
          ['Minister', v(s, 'minister')],
          ['Remarks', v(s, 'remarks')],   // right under the minister; printed only when there is a remark
        ]}
      />
      <Certified register="Confirmation" />
    </Certificate>
  )
}
