import { Certificate, Para } from './layout'
import { personWords } from './person'
import type { TemplateProps } from './types'

/** PARISHIONER CERTIFICATE (spec §4.15, legacy cert 15). Source: parishioners. */
export default function ParishionerCert({ b, s }: TemplateProps) {
  const p = personWords(b, s)
  return (
    <Certificate b={b} title="PARISHIONER CERTIFICATE">
      <Para indent>This is to certify that {p.who} {p.childOf} is a member of this parish community.</Para>
    </Certificate>
  )
}
