import { Certificate, Para, v } from './layout'
import { FamilyRows, MemberBlocks } from './family'
import type { TemplateProps } from './types'

/**
 * TRANSFER CERTIFICATE (spec §4.18, legacy cert 14). Source: transfers; members = those marked Transferred out.
 * Improvement: the destination parish/diocese is printed as the addressee.
 */
export default function Transfer({ b, s }: TemplateProps) {
  const head = v(s, 'headOfFamily') || v(b.family, 'headPerson')
  const familyName = v(s, 'familyName') || v(b.family, 'name')
  const toParish = v(s, 'toParish')
  const toDiocese = v(s, 'toDiocese')
  return (
    <Certificate b={b} title="TRANSFER CERTIFICATE">
      {(toParish || toDiocese) && (
        <div style={{ margin: '2mm 0 4mm', lineHeight: 1.45 }}>
          <div>To</div>
          <div style={{ paddingLeft: '8mm' }}>
            <div>The Vicar</div>
            {toParish && <div>{toParish}</div>}
            {toDiocese && <div>{/\bdiocese\b/i.test(toDiocese) ? toDiocese : `Diocese of ${toDiocese}`}</div>}
          </div>
        </div>
      )}
      <Para>Dear Rev. Father,</Para>
      <Para indent>
        {head}{familyName ? ` (${familyName})` : ''} and family of this parish would like to be enrolled in your parish. Hereby I recommend their
        request for the same and there is no objection in accepting the family in your parish. The details given below are the extract from the
        register maintained in this church.
      </Para>
      <FamilyRows f={b.family} ward={v(s, 'ward') || undefined} />
      <MemberBlocks members={b.members} />
    </Certificate>
  )
}
