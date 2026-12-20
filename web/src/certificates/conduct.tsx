import { Certificate, Para } from './layout'
import { personWords } from './person'
import type { TemplateProps } from './types'

/** CERTIFICATE OF CONDUCT (spec §4.14, legacy cert 13; centred paragraph). Source: parishioners. */
export default function Conduct({ b, s }: TemplateProps) {
  const p = personWords(b, s)
  return (
    <Certificate b={b} title="CERTIFICATE OF CONDUCT">
      <Para center>
        This is to certify that {p.who} {p.childOf} is a member of this parish and to the best of my knowledge and belief, {p.his} conduct is good.
      </Para>
    </Certificate>
  )
}
