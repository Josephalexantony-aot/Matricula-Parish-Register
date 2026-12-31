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
          ['Place of Birth', v(s, 'placeOfBirth')],
          ['Date of Birth', dt(s.dateOfBirth)],
          ['Place of Baptism', v(s, 'baptisedAt')],
          ['Date of Baptism', dt(s.dateOfBaptism)],
          ['Date of Confirmation', dt(s.dateOfConfirmation)],
          ['Godfather :Name, Parish, Family', v(s, 'godfather')],
          ['Godmother :Name, Parish, Family', v(s, 'godmother')],
          ['Parish', v(s, 'parish')],
          ['Diocese', v(s, 'diocese')],
          ['Baptized By', v(s, 'baptisedBy')],
          ['Remarks', v(s, 'remarks')],   // right under the minister; printed only when there is a remark
        ]}
      />
      <Certified register="Baptism" />
    </Certificate>
  )
}
