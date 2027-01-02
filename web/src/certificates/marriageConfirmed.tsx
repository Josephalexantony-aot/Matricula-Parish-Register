import { Certificate } from './layout'
import { MarriageBody } from './marriage'
import type { TemplateProps } from './types'

/** MARRIAGE REGISTER ENTRY CONFIRMED - FORM E (spec §4.11, legacy cert 10): the same layout as Form D (Jan 2027). Source: marriages. */
export default function MarriageConfirmed({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="MARRIAGE REGISTER ENTRY CONFIRMED - FORM E" remarks={false}>
      <MarriageBody b={b} s={s} />
    </Certificate>
  )
}
