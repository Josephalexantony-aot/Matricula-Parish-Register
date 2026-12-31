import { Certificate } from './layout'
import { FamilyRows, MemberBlocks } from './family'
import type { TemplateProps } from './types'

/** AALMASTHITHI CERTIFICATE (family status, spec §4.19, legacy cert 19). Source: families; members = current (Active) members. */
export default function Aalmasthithi({ b, s }: TemplateProps) {
  return (
    <Certificate b={b} title="AALMASTHITHI CERTIFICATE" remarks={false}>
      <FamilyRows f={b.family ?? s} />
      <MemberBlocks members={b.members} />
    </Certificate>
  )
}
