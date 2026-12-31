import { isFemale, nameWithBaptismal, v } from './layout'
import type { CertificateBundle, Rec } from './types'

/** "Ambattu (John)" → "Ambattu": the family's name without the head of the family that its title adds in brackets. */
export const withoutHead = (title: string) => title.replace(/\s*\([^()]*\)\s*$/, '').trim()

/** The family (house) name for a member's certificate: the family's own name, never with the head of the family. */
export const houseOf = (b: CertificateBundle, s: Rec) =>
  v(b.family, 'name') || withoutHead(b.certificate.houseName ?? '') || withoutHead(v(s, 'familyIdTitle'))

/** Wording pieces of the parishioner certificates (spec §4.13–§4.16). */
export function personWords(b: CertificateBundle, s: Rec) {
  const female = isFemale(s)
  const house = houseOf(b, s)
  const who = nameWithBaptismal(v(s, 'name'), v(s, 'baptismalName'))
  return {
    female,
    /** "{name} ({baptismal_name}), {house_name}" */
    who: house ? `${who}, ${house}` : who,
    /** "{Son|Daughter} of {father} and {mother}" */
    childOf: `${female ? 'Daughter' : 'Son'} of ${v(s, 'fatherName')} and ${v(s, 'motherName')}`,
    his: female ? 'her' : 'his',
  }
}
