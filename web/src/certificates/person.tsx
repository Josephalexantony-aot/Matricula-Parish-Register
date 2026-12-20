import { isFemale, nameWithBaptismal, v } from './layout'
import type { CertificateBundle, Rec } from './types'

/** Wording pieces of the parishioner certificates (spec §4.13–§4.16). */
export function personWords(b: CertificateBundle, s: Rec) {
  const female = isFemale(s)
  const house = b.certificate.houseName || v(b.family, 'name') || v(s, 'familyIdTitle')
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
