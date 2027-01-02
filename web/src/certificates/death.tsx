import { Certificate, Para, Rows, dt, sexLabel, v } from './layout'
import type { TemplateProps } from './types'

/** CERTIFICATE OF DEATH (spec §4.17, legacy cert 17). Source: deaths. Cause of death is not printed. */
export default function Death({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="CERTIFICATE OF DEATH" remarks={false}>
      <Para>This is to certify that the following information has been taken from the Death Register maintained in the office of this parish.</Para>
      <Rows
        rows={[
          ['Registration No.', v(s, 'registrationNo')],
          ['Family Name', v(s, 'houseName')],
          ['Baptismal Name', v(s, 'baptismName')],
          ['Civil Name', v(s, 'civilName')],
          ['Male / Female', sexLabel(s.gender)],
          ['Name of Father', v(s, 'fatherName')],
          ['Name of Mother', v(s, 'motherName')],
          ['Name of Husband/Wife', v(s, 'spouseName')],
          ['Parish', v(s, 'parish')],
          ['Diocese', v(s, 'diocese')],
          ['Date of Birth', dt(s.dateOfBirth)],
          ['Date of Baptism', dt(s.dateOfBaptism)],
          ['Date of Confirmation', dt(s.dateOfConfirmation)],
          ['Date of Communion', dt(s.dateOfCommunion)],
          ['Date of Death', dt(s.dateOfDeath)],
          ['Date of Funeral', dt(s.dateOfFuneral)],
          ['Place of Funeral', v(s, 'funeralPlace')],
          ['Minister', v(s, 'minister')],
          ['Remarks', v(s, 'remarks')],   // printed only when there is a remark
        ]}
      />
    </Certificate>
  )
}
