import { Certificate, Certified, Rows, dt, sexLabel, v } from './layout'
import type { TemplateProps } from './types'

/** CERTIFICATE OF BAPTISM (spec §4.3, legacy cert 2). Source: baptisms. */
export default function Baptism({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF BAPTISM" remarks={false}>
      <Rows
        rows={[
          ['Registration No.', v(s, 'registrationNo')],
          ['Family Name', v(s, 'houseName')],
          ['Baptismal Name', v(s, 'baptismName')],
          ['Civil Name', v(s, 'petName')],
          ['Male / Female', sexLabel(s.gender)],
          ['Name of Father', v(s, 'fatherName')],
          ['Name of Mother', v(s, 'motherName')],
          ['Parish', v(s, 'parish')],
          ['Diocese', v(s, 'diocese')],
          ['Date of Birth', dt(s.dateOfBirth)],
          ['Place of Birth', v(s, 'placeOfBirth')],
          ['Date of Baptism', dt(s.dateOfBaptism)],
          ['Place of Baptism', v(s, 'baptisedAt')],
          ['Date of Confirmation', dt(s.dateOfConfirmation)],
          ['Godfather : Parish, House Name, Name', v(s, 'godfather')],
          ['Godmother : Parish, House Name, Name', v(s, 'godmother')],
          ['Baptized By', v(s, 'baptisedBy')],
          ['Remarks', v(s, 'remarks')],   // right under the minister; printed only when there is a remark
        ]}
      />
      <Certified register="Baptism" />
    </Certificate>
  )
}
