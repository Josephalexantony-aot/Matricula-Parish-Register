import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export type FieldType =
  | 'Text' | 'LongText' | 'Date' | 'Integer' | 'Decimal' | 'Bool' | 'Select' | 'Sex' | 'Reference'
  | 'Phone' | 'Email' | 'Year' | 'Time'

export interface FieldDef {
  key: string
  label: string
  type: FieldType
  required: boolean
  options: string[] | null
  allowOther: boolean
  list: boolean
  search: boolean
  filter: boolean
  section: string | null
  ref: string | null
  maxLength: number | null
  help: string | null
  notFuture: boolean
  readOnly: boolean
  wide: boolean
  /** not shown on the form for a new record */
  hideOnNew?: boolean
  /** never shown on a form or record page (kept for the title, list and search) */
  hidden?: boolean
  /** special input, e.g. 'familyMembers' */
  input?: string | null
  malayalam: boolean
}

export interface ModuleDef {
  key: string
  title: string
  singular: string
  menu: string
  icon: string | null
  description: string | null
  titleField: string
  subtitleField: string | null
  defaultSort: string
  defaultSortDesc: boolean
  hiddenInMenu: boolean
  customRoute: string | null
  certificates: CertificateTypeRef[]
  canCreate: boolean
  canEdit: boolean
  canDelete: boolean
  fields: FieldDef[]
}

export interface CertificateTypeRef { key: string; name: string; parties: string[] | null }

export interface Meta { menus: string[]; modules: ModuleDef[] }

export type RecordData = Record<string, unknown> & { id: string; _title?: string }

export function useMeta() {
  return useQuery({ queryKey: ['meta'], queryFn: () => api.get<Meta>('/meta'), staleTime: Infinity })
}

export function useModule(key: string | undefined) {
  const meta = useMeta()
  return { ...meta, module: meta.data?.modules.find((m) => m.key === key) }
}

/** Where a record of a module is shown (custom screens for families/parishioners, generic otherwise). */
export function recordPath(m: Pick<ModuleDef, 'key' | 'customRoute'>, id: string) {
  return m.customRoute ? `${m.customRoute}/${id}` : `/m/${m.key}/${id}`
}

export function listPath(m: Pick<ModuleDef, 'key' | 'customRoute'>) {
  return m.customRoute ?? `/m/${m.key}`
}
