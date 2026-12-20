/**
 * How the three access levels are named and explained in the app. The stored values (Admin / Clerk / Viewer) never
 * change — only these labels — so renaming them needs no data change.
 */
export const ROLES = {
  Admin: {
    label: 'Vicar',
    who: 'The vicar, or a deputy he trusts',
    can: 'Full control: everything below, plus deleting records, parish settings, users, backups and the activity log.',
  },
  Clerk: {
    label: 'Parish Secretary',
    who: 'Parish office staff, or the assistant vicar',
    can: 'Day-to-day work: adds and edits families, members and register entries, issues certificates, uploads documents.',
  },
  Viewer: {
    label: 'Trustee (view only)',
    who: 'Trustees (kaikaran), ward leaders, auditors',
    can: 'Looks up records, prints lists and reprints certificates. Cannot change anything.',
  },
} as const

export type RoleKey = keyof typeof ROLES

export const roleLabel = (role: string) => ROLES[role as RoleKey]?.label ?? role
