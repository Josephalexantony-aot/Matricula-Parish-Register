import { Certificate, Para, Rows, dt, sexLabel, v } from './layout'
import type { TemplateProps } from './types'

/** Application for Marriage Preparation Course (spec §4.20, legacy cert 20; boxed title). Source: parishioners. */
export default function PreMarriage({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="Application for Marriage Preparation Course" boxedTitle>
      <Para indent>
        There is no objection in admitting the following person for marriage preparation course. Kindly issue a certificate for the course
        conducted by your institution.
      </Para>
      <Rows
        rows={[
          ['Name', v(s, 'name')],
          ['Baptismal Name', v(s, 'baptismalName')],
          ['Family Name', b.certificate.houseName || v(b.family, 'name') || v(s, 'familyIdTitle')],
          ['Male/Female', sexLabel(s.gender)],
          ['Name of Father', v(s, 'fatherName')],
          ['Name of Mother', v(s, 'motherName')],
          ['Date of Birth', dt(s.dateOfBirth)],
          ['Date of Baptism', dt(s.baptismDate)],
          ['Parish', b.parish.parishName],
          ['Diocese', b.parish.diocese ?? ''],
          ['Place', v(s, 'place')],
        ]}
      />
    </Certificate>
  )
}
