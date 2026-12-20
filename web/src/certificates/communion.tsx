import { Certificate, Certified, Rows, dt, sexLabel, v } from './layout'
import type { TemplateProps } from './types'

/** CERTIFICATE OF HOLY COMMUNION (spec §4.6, legacy cert 5). Source: communions. */
export default function Communion({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF HOLY COMMUNION">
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
          ['Date of Baptism', dt(s.dateOfBaptism)],
          ['Date of Holy Communion', dt(s.dateOfCommunion)],
          ['Place of Holy Communion', v(s, 'placeOfCommunion')],
          ['Minister', v(s, 'minister')],
        ]}
      />
      <Certified register="Holy Communion" />
    </Certificate>
  )
}
