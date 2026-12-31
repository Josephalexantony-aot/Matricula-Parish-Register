import { Certificate } from './layout'
import { MarriageBody } from './marriage'
import type { TemplateProps } from './types'

/** MARRIAGE REGISTER ENTRY CONFIRMED - FORM E (spec §4.11, legacy cert 10): Form D without Remarks. Source: marriages. */
export default function MarriageConfirmed({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="MARRIAGE REGISTER ENTRY CONFIRMED - FORM E" remarks={false}>
      <MarriageBody b={b} s={s} remarks={false} />
    </Certificate>
  )
}
