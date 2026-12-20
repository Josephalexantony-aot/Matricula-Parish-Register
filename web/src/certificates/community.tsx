import { Certificate, Para } from './layout'
import { personWords } from './person'
import type { TemplateProps } from './types'

/**
 * COMMUNITY CERTIFICATE (spec §4.16, legacy cert 16). Source: parishioners.
 * The legacy text hard-coded the diocese and rite; they now come from Parish settings (Diocese, Rite).
 */
export default function Community({ b, s }: TemplateProps) {
  const p = personWords(b, s)
  const diocese = (b.parish.diocese ?? '').trim()
  const dioceseText = !diocese ? '' : /\bdiocese\b/i.test(diocese) ? diocese : `${diocese} diocese`
  const rite = (b.parish.rite ?? '').trim().replace(/\s*Catholic Church$/i, '')
  const church = rite ? `${rite} Catholic Church` : 'the Catholic Church'
  const belongs = dioceseText ? ` which belongs to ${dioceseText} under ${church}` : ` of ${church}`
  return (
    <Certificate b={b} title="COMMUNITY CERTIFICATE">
      <Para indent>This is to certify that {p.who} {p.childOf} is a member of this parish community{belongs}.</Para>
    </Certificate>
  )
}
