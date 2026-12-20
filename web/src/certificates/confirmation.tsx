import { Certificate, Certified, Rows, dt, sexLabel, v } from './layout'
import type { TemplateProps } from './types'

/** CERTIFICATE OF CONFIRMATION (spec §4.5, legacy cert 4; bordered title). Source: confirmations. */
export default function Confirmation({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF CONFIRMATION" boxedTitle>
      <Rows
        rows={[
          ['Registration No', v(s, 'registrationNo')],
          ['Family Name', v(s, 'houseName')],
          ['Baptismal Name', v(s, 'baptismName')],
          ['Civil Name', v(s, 'civilName')],
          ['Male / Female', sexLabel(s.gender)],
          ['Name of Father', v(s, 'fatherName')],
          ['Name of Mother', v(s, 'motherName')],
          ['Parish', v(s, 'parish')],
          ['Diocese', v(s, 'diocese')],
          ['Date of Birth', dt(s.dateOfBirth)],
          ['Date of Baptism', dt(s.dateOfBaptism)],
          ['Date of Confirmation', dt(s.dateOfConfirmation)],
          ['Godfather / Godmother', v(s, 'godparent')],
          ['Place of Confirmation', v(s, 'placeOfConfirmation')],
          ['Minister', v(s, 'minister')],
        ]}
      />
      <Certified register="Confirmation" />
    </Certificate>
  )
}
