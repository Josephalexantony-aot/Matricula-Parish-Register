import type { ReactNode } from 'react'
import { dt, v, type PartyRow } from './layout'
import type { Rec } from './types'

export type Side = 'groom' | 'bride'
type Cell = (side: Side) => ReactNode

const cap = (k: string) => k[0].toUpperCase() + k.slice(1)

/** Text field of one party ("groom" + "HouseName" → groomHouseName). */
export const pv = (s: Rec, side: Side, key: string) => v(s, side + cap(key))
/** Date field of one party. */
export const pd = (s: Rec, side: Side, key: string) => dt(s[side + cap(key)])

/** Builds BRIDEGROOM | BRIDE rows from [label, cell(side)] pairs. */
export function coupleRows(spec: [string, Cell][]): PartyRow[] {
  return spec.map(([label, cell]) => [label, cell('groom'), cell('bride')])
}

/** The rows shared by the betrothal/marriage certificates, in legacy order (spec §4.8–§4.12). */
export function partyRows(s: Rec, opts: { dates: boolean; confirmation?: Cell }): PartyRow[] {
  const t = (k: string): Cell => (side) => pv(s, side, k)
  const d = (k: string): Cell => (side) => pd(s, side, k)
  const spec: [string, Cell][] = [
    ['House Name', t('houseName')],
    ['Baptismal Name', t('baptismName')],
    ['Official Name', t('civilName')],
  ]
  if (opts.dates) {
    spec.push(['Date of Birth', d('dateOfBirth')], ['Date of Baptism', d('dateOfBaptism')])
    if (opts.confirmation) spec.push(['Date of Confirmation', opts.confirmation])
  }
  spec.push(['Name of Father', t('fatherName')], ['Name of Mother', t('motherName')], ['Parish', t('parish')], ['Diocese', t('diocese')])
  return coupleRows(spec)
}
