import { Certificate, Certified, Rows, dt, sexLabel, v } from './layout'
import type { TemplateProps } from './types'

/** CERTIFICATE OF BIRTH (spec §4.4, legacy cert 1). Source: baptisms. Now printed with the normal date/signature footer. */
export default function Birth({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF BIRTH">
      <Rows
        rows={[
          ['Registration No.', v(s, 'registrationNo')],
          ['Name', v(s, 'petName')],
          ['Family Name', v(s, 'houseName')],
          ['Baptismal Name', v(s, 'baptismName')],
          ['Male / Female', sexLabel(s.gender)],
          ['Name of Father', v(s, 'fatherName')],
          ['Name of Mother', v(s, 'motherName')],
          ['Place of Birth', v(s, 'placeOfBirth')],
          ['Date of Birth', dt(s.dateOfBirth)],
        ]}
      />
      <Certified />
    </Certificate>
  )
}
