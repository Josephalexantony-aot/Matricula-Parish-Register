import { Certificate, Para } from './layout'
import { personWords } from './person'
import type { TemplateProps } from './types'

/** ELIGIBILITY CERTIFICATE TO BE GODFATHER / GODMOTHER (spec §4.13, legacy cert 12). Source: parishioners. */
export default function Godparent({ b, s }: TemplateProps) {
  const p = personWords(b, s)
  const role = p.female ? 'godmother' : 'godfather'
  return (
    <Certificate b={b} title={`ELIGIBILITY CERTIFICATE TO BE ${role.toUpperCase()}`}>
      <Para indent>
        This is to certify that there is no objection to admit {p.who} of this parish to be {role} in the sacrament of Holy Baptism.
      </Para>
    </Certificate>
  )
}
