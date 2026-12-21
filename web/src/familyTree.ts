/**
 * Builds the family tree of ONE household from its members' typed data.
 *
 * The records have no father/mother/spouse links, only typed names and a "relation to head" text. So the tree is inferred,
 * in this order of trust:
 *   1. typed parent names that match a person of a plausible age and generation in the household;
 *   2. "Son of X" / "Wife of X" positions that name another member;
 *   3. the plain position ("Son", "Wife", "Grand son", "Mother" …) relative to the head.
 * Anything that cannot be placed with confidence is shown separately, never guessed.
 *
 * Pure functions, no React: tested against all families with web/…/familyTree.test (see docs/build/family-tree.md).
 */

export interface TreeMember {
  id: string
  name: string
  baptismalName?: string | null
  nameMalayalam?: string | null
  gender: 'M' | 'F' | string | null
  familyPosition: string | null
  isFamilyHead: boolean
  sortOrder?: number
  dateOfBirth: string | null
  fatherName: string | null
  motherName: string | null
  spouseName: string | null
  status: string
  marriageDate?: string | null
}

export type Role = 'head' | 'spouse' | 'parent' | 'child' | 'grandchild' | 'inlaw' | 'sibling' | 'siblingInLaw' | 'relative' | 'unknown'

export interface TreePerson extends TreeMember {
  role: Role
  /** generation relative to the head (0), from the position text; null = unknown */
  gen: number | null
  /** how the relation is shown on the card, e.g. "Daughter-in-law" */
  label: string
  /** the member this person's position refers to ("Son of X"), if any */
  refId: string | null
  fatherId: string | null
  motherId: string | null
  partnerId: string | null
  /** true when the partner link was guessed (single possible candidate) rather than stated */
  partnerInferred: boolean
  /** true when the parent link comes only from the position, not from typed parent names */
  parentsFromPosition: boolean
}

export interface TreeUnit {
  /** one person, or two partners (first = the one the family descends from, usually the husband) */
  people: TreePerson[]
  children: TreeUnit[]
}

export interface FamilyTree {
  /** the tree containing the head (from the oldest ancestor present down to grandchildren) */
  main: TreeUnit | null
  /** other branches of the household without a typed link to the main tree (e.g. the head's brother and his family) */
  others: TreeUnit[]
  /** people who could not be placed: no parent recorded and nothing to attach them to */
  loose: TreePerson[]
  headId: string | null
  headInferred: boolean
  all: Map<string, TreePerson>
}

// ------------------------------------------------------------------------------------------------ names

const initial = (t: string) => t.length <= 1

function tokens(s: string | null | undefined): string[] {
  const all = (s ?? '').toLowerCase().normalize('NFC').split(/[^\p{L}]+/u).filter(Boolean)
  const strong = all.filter((t) => !initial(t))
  return strong.length ? strong : all
}

/** 3 = same name, 2 = first name equal or one name contained in the other, 1 = a shared word, 0 = no match */
export function nameScore(typed: string | null | undefined, actual: string | null | undefined, alt?: string | null): number {
  const a = tokens(typed)
  if (!a.length) return 0
  let best = 0
  for (const candidate of [actual, alt]) {
    const b = tokens(candidate)
    if (!b.length) continue
    if (a.length === b.length && a.every((t, i) => t === b[i])) return 3
    const sub = (x: string[], y: string[]) => x.every((t) => y.includes(t))
    if (a[0] === b[0] || sub(a, b) || sub(b, a)) best = Math.max(best, 2)
    else if (a.some((t) => b.includes(t))) best = Math.max(best, 1)
  }
  return best
}

const score = (typed: string | null, p: TreeMember) => nameScore(typed, p.name, p.baptismalName)

// ------------------------------------------------------------------------------------------------ positions

const RELATIVE = /^(son|daughter|wife|husband|sister|brother|mother|father)(?:'s)?\s*(?:of|pf|to)\s+(.+)$/i

function classify(p: TreeMember): { role: Role; gen: number | null; label: string; refName: string | null; refKind: string | null } {
  const raw = (p.familyPosition ?? '').trim()
  const pos = raw.toLowerCase().replace(/\s+/g, ' ')
  const rel = RELATIVE.exec(raw)
  const pretty = raw.replace(/\s+/g, ' ')
  if (p.isFamilyHead || pos === 'family head' || pos === 'head') return { role: 'head', gen: 0, label: 'Head of family', refName: null, refKind: null }
  if (rel) {
    const kind = rel[1].toLowerCase()
    const role: Role = kind === 'son' || kind === 'daughter' ? 'child' : kind === 'wife' || kind === 'husband' ? 'spouse' : kind === 'sister' || kind === 'brother' ? 'sibling' : 'parent'
    return { role, gen: null, label: capitalise(kind === 'wife' ? 'wife' : kind), refName: rel[2].trim(), refKind: kind }
  }
  if (/great.?grand/.test(pos)) return { role: 'grandchild', gen: 3, label: 'Great-grandchild', refName: null, refKind: null }
  if (/grand/.test(pos)) return { role: 'grandchild', gen: 2, label: p.gender === 'F' ? 'Granddaughter' : p.gender === 'M' ? 'Grandson' : 'Grandchild', refName: null, refKind: null }
  if (/(daughter|son).?in.?law/.test(pos)) return { role: 'inlaw', gen: 1, label: /^son/.test(pos) ? 'Son-in-law' : 'Daughter-in-law', refName: null, refKind: null }
  if (/(brother|sister).?in.?law|brother'?s wife|sister'?s husband/.test(pos)) return { role: 'siblingInLaw', gen: 0, label: pretty, refName: null, refKind: null }
  if (/(mother|father).?in.?law/.test(pos)) return { role: 'parent', gen: -1, label: pretty, refName: null, refKind: null }
  if (/^(wife|husband)$/.test(pos)) return { role: 'spouse', gen: 0, label: capitalise(pos), refName: null, refKind: null }
  if (/^(mother|father)$/.test(pos)) return { role: 'parent', gen: -1, label: capitalise(pos), refName: null, refKind: null }
  if (/^(son|daughter)$/.test(pos)) return { role: 'child', gen: 1, label: capitalise(pos), refName: null, refKind: null }
  if (/^(brother|sister)$/.test(pos)) return { role: 'sibling', gen: 0, label: capitalise(pos), refName: null, refKind: null }
  if (/(nephew|niece|brother'?s (son|daughter)|sister'?s (son|daughter))/.test(pos)) return { role: 'relative', gen: 1, label: pretty, refName: null, refKind: null }
  if (/(uncle|aunt)/.test(pos)) return { role: 'relative', gen: -1, label: pretty, refName: null, refKind: null }
  return { role: 'unknown', gen: null, label: pretty || 'Member', refName: null, refKind: null }
}

function capitalise(s: string) { return s ? s[0].toUpperCase() + s.slice(1) : s }

// ------------------------------------------------------------------------------------------------ dates

const year = (d: string | null | undefined) => (d ? Number(d.slice(0, 4)) || null : null)
export function ageOf(dob: string | null, today = new Date()): number | null {
  const y = year(dob)
  if (!y) return null
  const m = Number(dob!.slice(5, 7)) || 1
  const d = Number(dob!.slice(8, 10)) || 1
  let a = today.getFullYear() - y
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) a--
  return a
}
const byBirth = (a: TreePerson, b: TreePerson) => (year(a.dateOfBirth) ?? 9999) - (year(b.dateOfBirth) ?? 9999)

// ------------------------------------------------------------------------------------------------ builder

export function buildFamilyTree(members: TreeMember[]): FamilyTree {
  const people: TreePerson[] = members.map((m) => {
    const c = classify(m)
    return {
      ...m, role: c.role, gen: c.gen, label: c.label, refId: null, fatherId: null, motherId: null,
      partnerId: null, partnerInferred: false, parentsFromPosition: false, _refName: c.refName, _refKind: c.refKind,
    } as TreePerson & { _refName: string | null; _refKind: string | null }
  })
  const byId = new Map(people.map((p) => [p.id, p]))
  const tmp = people as (TreePerson & { _refName: string | null; _refKind: string | null })[]

  // ---- the head ---------------------------------------------------------------------------------
  let headInferred = false
  let heads = people.filter((p) => p.role === 'head').sort(byBirth)
  if (heads.length === 0) {
    // no head recorded: the oldest adult who is not recorded as someone's child, parent, grandchild or in-law
    const pool = people.filter((p) => !['child', 'grandchild', 'inlaw', 'spouse', 'parent'].includes(p.role))
    const pick = [...(pool.length ? pool : people)].sort(byBirth)[0]
    if (pick) { pick.role = 'head'; pick.gen = 0; pick.label = 'Head of family (assumed)'; heads = [pick]; headInferred = true }
  }
  const head = heads[0] ?? null
  // a second "head": treat as a sibling of the first
  for (const extra of heads.slice(1)) { extra.role = 'sibling'; extra.gen = 0; extra.label = extra.label === 'Head of family' ? 'Also marked head' : extra.label }

  // ---- positions that name another member ("Son of X", "Wife of X") -----------------------------
  for (const p of tmp) {
    if (!p._refName) continue
    const cands = people.filter((o) => o.id !== p.id).map((o) => ({ o, s: score(p._refName, o) })).filter((x) => x.s >= 2)
    // a "Son of X" names a parent: it must be older, a "Wife of X" a partner of the other gender
    const fit = cands.filter(({ o }) => {
      if (p._refKind === 'son' || p._refKind === 'daughter') return olderBy(o, p, 12)
      if (p._refKind === 'wife') return o.gender !== 'F'
      if (p._refKind === 'husband') return o.gender !== 'M'
      return true
    })
    const best = fit.sort((a, b) => b.s - a.s)
    if (best.length && (best.length === 1 || best[0].s > best[1].s)) p.refId = best[0].o.id
  }
  // generation of "X of NAME" people follows the person they refer to
  for (let pass = 0; pass < 3; pass++) {
    for (const p of tmp) {
      if (p.gen !== null || !p.refId) continue
      const t = byId.get(p.refId)
      if (!t || t.gen === null) continue
      p.gen = p._refKind === 'son' || p._refKind === 'daughter' ? t.gen + 1 : t.gen
    }
  }

  // ---- parents from typed names -----------------------------------------------------------------
  const marriedIn = (p: TreePerson) => p.role === 'inlaw' || p.role === 'spouse' || p.role === 'siblingInLaw'
  const pickParent = (p: TreePerson, typed: string | null, gender: 'M' | 'F'): string | null => {
    if (!typed?.trim()) return null
    const scored: { o: TreePerson; s: number }[] = []
    for (const o of people) {
      if (o.id === p.id || (o.gender && o.gender !== gender)) continue
      const ns = score(typed, o)
      if (ns < 2) continue
      if (!olderBy(o, p, 13)) continue                       // a parent is clearly older than the child
      if (o.gen !== null && p.gen !== null && o.gen >= p.gen) continue   // …and one generation up
      if (o.role === 'grandchild' && p.role !== 'grandchild') continue
      let s = ns * 10
      if (o.gen !== null && p.gen !== null) s += o.gen === p.gen - 1 ? 2 : 0.5
      const gap = (year(p.dateOfBirth) ?? 0) - (year(o.dateOfBirth) ?? 0)
      if (year(p.dateOfBirth) && year(o.dateOfBirth) && gap >= 18 && gap <= 45) s += 1
      scored.push({ o, s })
    }
    scored.sort((x, y) => y.s - x.s)
    if (!scored.length) return null
    if (scored.length > 1 && scored[0].s - scored[1].s < 1) return null    // two equally good matches: do not guess
    return scored[0].o.id
  }
  for (const p of people) {
    if (marriedIn(p)) continue            // their typed parents belong to another family
    p.fatherId = pickParent(p, p.fatherName, 'M')
    p.motherId = pickParent(p, p.motherName, 'F')
  }

  // ---- parents from positions, where the names did not settle it --------------------------------
  const spouseOfHead = head ? findSpouseOfHead(people, head) : null
  for (const p of tmp) {
    if (p.fatherId || p.motherId) continue
    if (p.refId && (p._refKind === 'son' || p._refKind === 'daughter')) {
      const t = byId.get(p.refId)!
      if (t.gender === 'F') p.motherId = t.id; else p.fatherId = t.id
      p.parentsFromPosition = true
    } else if (p.role === 'child' && p.gen === 1 && head) {
      // "Son"/"Daughter" of the head and his wife
      if (head.gender === 'F') p.motherId = head.id; else p.fatherId = head.id
      if (spouseOfHead) { if (spouseOfHead.gender === 'F') p.motherId = p.motherId ?? spouseOfHead.id; else p.fatherId = p.fatherId ?? spouseOfHead.id }
      p.parentsFromPosition = true
    }
  }
  // the head's own parents, when they are in the household as plain "Mother"/"Father"
  if (head && !head.fatherId && !head.motherId) {
    const parents = people.filter((p) => p.role === 'parent' && !p.refId && /^(mother|father)$/i.test(p.label))
    for (const par of parents) {
      if (par.gender === 'F' && !head.motherId && olderBy(par, head, 13)) { head.motherId = par.id; head.parentsFromPosition = true }
      if (par.gender === 'M' && !head.fatherId && olderBy(par, head, 13)) { head.fatherId = par.id; head.parentsFromPosition = true }
    }
  }
  // the head's brothers and sisters share the head's parents, when those are in the household
  if (head && (head.fatherId || head.motherId)) {
    for (const p of people) {
      if (p.role !== 'sibling' || p.fatherId || p.motherId) continue
      p.fatherId = head.fatherId; p.motherId = head.motherId; p.parentsFromPosition = true
    }
  }

  // ---- partners ---------------------------------------------------------------------------------
  const thisYear = new Date().getFullYear()
  /** two adults of the other gender, born not more than 30 years apart */
  const plausibleCouple = (a: TreePerson, b: TreePerson) => {
    const ya = year(a.dateOfBirth), yb = year(b.dateOfBirth)
    if ((ya && thisYear - ya < 16) || (yb && thisYear - yb < 16)) return false
    if (ya && yb && Math.abs(ya - yb) > 30) return false
    return true
  }
  const pair = (a: TreePerson | null | undefined, b: TreePerson | null | undefined, inferred = false) => {
    if (!a || !b || a.id === b.id || a.partnerId || b.partnerId) return
    if (a.gender && b.gender && a.gender === b.gender) return
    if (!plausibleCouple(a, b)) return
    a.partnerId = b.id; b.partnerId = a.id
    a.partnerInferred = b.partnerInferred = inferred
  }
  pair(head, spouseOfHead)
  // two people typed as the parents of the same child are a couple
  for (const p of people) { if (p.fatherId && p.motherId) pair(byId.get(p.fatherId), byId.get(p.motherId)) }
  // "Wife of X" / "Husband of X"
  for (const p of tmp) { if (p.refId && (p._refKind === 'wife' || p._refKind === 'husband')) pair(byId.get(p.refId), p) }
  // typed spouse name
  for (const p of people) {
    if (p.partnerId || !p.spouseName?.trim()) continue
    const c = people.filter((o) => o.id !== p.id && !o.partnerId && (!o.gender || !p.gender || o.gender !== p.gender) && score(p.spouseName, o) >= 2)
    if (c.length === 1) pair(p, c[0])
  }
  // a daughter-in-law / son-in-law with no stated partner: the only unpartnered adult child of the other gender
  for (const p of people) {
    if (p.partnerId || p.role !== 'inlaw') continue
    const c = people.filter((o) => !o.partnerId && o.role === 'child' && o.id !== p.id && (!o.gender || !p.gender || o.gender !== p.gender) && (ageOf(o.dateOfBirth) ?? 30) >= 18)
    if (c.length === 1) pair(c[0], p, true)
  }

  // ---- units and the tree -----------------------------------------------------------------------
  const unitOf = new Map<string, TreeUnit>()
  const units: TreeUnit[] = []
  for (const p of [...people].sort(byBirth)) {
    if (unitOf.has(p.id)) continue
    const partner = p.partnerId ? byId.get(p.partnerId)! : null
    // the husband first; same gender (should not happen) falls back to the older
    const pair2 = partner ? ([p, partner].sort((a, b) => (a.gender === 'M' ? -1 : b.gender === 'M' ? 1 : 0)) as TreePerson[]) : [p]
    const unit: TreeUnit = { people: pair2, children: [] }
    units.push(unit)
    for (const x of pair2) unitOf.set(x.id, unit)
  }
  const parentUnit = new Map<TreeUnit, TreeUnit>()
  for (const u of units) {
    // a married-in person's parents are not in the household, so prefer the descendant's own parents
    const order = [...u.people].sort((a, b) => Number(marriedIn(a)) - Number(marriedIn(b)))
    for (const p of order) {
      const pid = p.fatherId ?? p.motherId
      const pu = pid ? unitOf.get(pid) : undefined
      if (pu && pu !== u) { parentUnit.set(u, pu); break }
    }
  }
  // break cycles (bad data): a unit may not be its own ancestor
  for (const u of units) {
    const seen = new Set<TreeUnit>([u])
    let cur = parentUnit.get(u)
    while (cur) {
      if (seen.has(cur)) { parentUnit.delete(u); break }
      seen.add(cur)
      cur = parentUnit.get(cur)
    }
  }
  for (const u of units) { const pu = parentUnit.get(u); if (pu) pu.children.push(u) }
  const sortKids = (u: TreeUnit) => { u.children.sort((a, b) => byBirth(a.people[0], b.people[0])); u.children.forEach(sortKids) }
  units.forEach(sortKids)

  // ---- what goes where --------------------------------------------------------------------------
  const roots = units.filter((u) => !parentUnit.has(u))
  const headUnit = head ? unitOf.get(head.id) ?? null : null
  let mainRoot: TreeUnit | null = null
  if (headUnit) { let cur = headUnit; while (parentUnit.has(cur)) cur = parentUnit.get(cur)!; mainRoot = cur }
  const others: TreeUnit[] = []
  const loose: TreePerson[] = []
  for (const r of roots) {
    if (r === mainRoot) continue
    const solo = r.people.length === 1 && r.children.length === 0
    const gen = r.people[0].gen
    // a lone person of the children's or grandchildren's generation with no recorded parent cannot be attached anywhere
    if (solo && gen !== null && gen >= 1) loose.push(r.people[0])
    else if (solo && gen === null && !['sibling', 'parent', 'siblingInLaw', 'relative'].includes(r.people[0].role)) loose.push(r.people[0])
    else others.push(r)
  }
  others.sort((a, b) => byBirth(a.people[0], b.people[0]))
  loose.sort(byBirth)

  return { main: mainRoot, others, loose, headId: head?.id ?? null, headInferred, all: byId }
}

function olderBy(older: TreeMember, younger: TreeMember, years: number): boolean {
  const a = year(older.dateOfBirth), b = year(younger.dateOfBirth)
  return a === null || b === null || b - a >= years
}

function findSpouseOfHead(people: TreePerson[], head: TreePerson): TreePerson | null {
  const c = people.filter((p) => p.role === 'spouse' && !p.refId && p.id !== head.id && (!p.gender || !head.gender || p.gender !== head.gender))
  if (!c.length) return null
  const hy = year(head.dateOfBirth)
  return [...c].sort((a, b) => Math.abs((year(a.dateOfBirth) ?? hy ?? 0) - (hy ?? 0)) - Math.abs((year(b.dateOfBirth) ?? hy ?? 0) - (hy ?? 0)))[0]
}

/** Every person in a tree structure, for checking that nobody is lost or shown twice. */
export function flatten(t: FamilyTree): TreePerson[] {
  const out: TreePerson[] = []
  const walk = (u: TreeUnit) => { out.push(...u.people); u.children.forEach(walk) }
  if (t.main) walk(t.main)
  t.others.forEach(walk)
  out.push(...t.loose)
  return out
}
