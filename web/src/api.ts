export type Gender = 'M' | 'F' | null

export interface Paged<T> {
  total: number
  page: number
  pageSize: number
  items: T[]
}

export interface Settings {
  parishName: string
  churchName: string | null
  place: string | null
  address: string | null
  forane: string | null
  diocese: string | null
  rite: string | null
  phone: string | null
  email: string | null
  vicarName: string | null
  assistantVicarName: string | null
  printLetterhead: boolean
  letterheadTopMarginMm: number
  certificateBorder: boolean
  /** the parish ID (from the old system, or entered in Parish settings) */
  legacyParishId: number | null
}

export interface Stats {
  families: number
  parishioners: number
  wards: number
  certificates: number
  certificatesThisYear: number
  settingsComplete: boolean
  registers: { key: string; title: string; total: number }[]
  recentCertificates: CertificateRow[]
}

export interface Ward { id: string; wardNo: number; name: string }

export interface FamilyRow {
  id: string
  familyNo: number | null
  registerBookNo: number | null
  registerPageNo: number | null
  name: string
  nameMalayalam: string | null
  headPerson: string | null
  houseNo: string | null
  place: string | null
  phone: string | null
  status: string
  ward: { wardNo: number; name: string } | null
  memberCount: number
  /** current members, head of family first */
  members: { id: string; name: string; familyPosition: string | null; isFamilyHead: boolean }[]
}

export interface Member {
  id: string
  name: string
  baptismalName: string | null
  nameMalayalam: string | null
  gender: Gender
  familyPosition: string | null
  isFamilyHead: boolean
  sortOrder: number
  dateOfBirth: string | null
  baptismDate: string | null
  holyCommunionDate: string | null
  confirmationDate: string | null
  marriageDate: string | null
  ordinationDate: string | null
  status: string
  mobile: string | null
  phone: string | null
  needsAttention: boolean
  notes: string | null
  baptismRecordId: string | null
}

/** GET /api/families/{id}: header fields + members (all statuses). Full field set: GET /api/m/families/{id}. */
export interface FamilyDetail {
  id: string
  legacyId: number | null
  familyNo: number | null
  registerBookNo: number | null
  registerPageNo: number | null
  name: string
  nameMalayalam: string | null
  headPerson: string | null
  headFatherName: string | null
  headMotherName: string | null
  headSpouseDetails: string | null
  houseNo: string | null
  place: string | null
  address: string | null
  phone: string | null
  residingFrom: string | null
  dateOfSeparation: string | null
  registrationYear: number | null
  status: string
  notes: string | null
  wardUnit: number | null
  ward: { id: string; wardNo: number; name: string } | null
  members: Member[]
}

/** GET /api/parishioners/{id} (person part). Full field set: GET /api/m/parishioners/{id}. */
export interface ParishionerDetail {
  id: string
  legacyId: number | null
  name: string
  baptismalName: string | null
  nameMalayalam: string | null
  gender: Gender
  familyPosition: string | null
  isFamilyHead: boolean
  sortOrder: number
  dateOfBirth: string | null
  baptismDate: string | null
  holyCommunionDate: string | null
  confirmationDate: string | null
  marriageDate: string | null
  ordinationDate: string | null
  fatherName: string | null
  motherName: string | null
  spouseName: string | null
  isMarried: boolean
  phone: string | null
  mobile: string | null
  email: string | null
  presentAddress: string | null
  place: string | null
  bloodGroup: string | null
  education: string | null
  occupation: string | null
  piousAssociations: string | null
  religiousStudy: string | null
  parishDuties: string | null
  representsFamily: boolean
  needsAttention: boolean
  marriedAndResiding: boolean
  deathDetails: string | null
  status: string
  notes: string | null
  family: { id: string; name: string; familyNo: number | null; status: string; ward: string | null } | null
  baptismRecords: { id: string; registrationNo: string | null; dateOfBaptism: string | null; baptismName: string }[]
  certificates: { id: string; serialNo: number; typeKey: string; certificateType: string; issueDate: string | null; sourceId: string | null; party: string | null; revision?: number }[]
  religious: { id: string; name: string; category: string | null; congregation: string | null; ordinationDate: string | null; professionDate: string | null }[]
}

/** Register entry linked to a person or family (GET /api/parishioners/{id}/registers, /api/families/{id}/registers). */
export interface LinkedRegisterEntry {
  module: string
  moduleTitle: string
  id: string
  title: string
  date: string | null
  role: string | null
}

export interface BaptismRow {
  id: string
  registrationNo: string | null
  bookNo: number | null
  pageNo: string | null
  baptismName: string
  houseName: string | null
  gender: Gender
  fatherName: string | null
  motherName: string | null
  dateOfBirth: string | null
  dateOfBaptism: string | null
  parishionerId: string | null
}

/** Editable fields of a baptism record (matches the API's BaptismInput). */
export interface BaptismInput {
  registrationNo: string | null
  bookNo: number | null
  pageNo: string | null
  baptismName: string
  petName: string | null
  gender: Gender
  houseName: string | null
  fatherName: string | null
  motherName: string | null
  dateOfBirth: string | null
  placeOfBirth: string | null
  dateOfBaptism: string | null
  parish: string | null
  diocese: string | null
  godfather: string | null
  godmother: string | null
  baptisedBy: string | null
  baptisedAt: string | null
  vicar: string | null
  fromOtherParish: string | null
  dateOfConfirmation: string | null
  dateOfHolyCommunion: string | null
  remarks: string | null
}

export interface BaptismDetail extends BaptismInput {
  id: string
  legacyId: number | null
  updatedAt: string
  parishioner: { id: string; name: string; familyId: string | null } | null
}

export interface CertificateRow {
  id: string
  serialNo: number
  typeKey: string
  certificateType: string
  name: string
  houseName: string | null
  issueDate: string | null
  signedBy?: string | null
  receivedBy?: string | null
  sourceModule?: string | null
  sourceId?: string | null
  imported?: boolean
  /** Number printed on the original certificate (old system). */
  originalNo?: number | null
  /** 1 when first issued; higher after it was issued again (updated). */
  revision?: number
}

export interface CertificateDetail extends CertificateRow {
  issuedBy: string | null
  remarks: string | null
  baptism: BaptismDetail | null
  parish: Settings | null
}

export interface ImportReport {
  SourcePath: string
  StartedAt: string
  FinishedAt: string
  Counts: Record<string, [number, number]>
  Notes: Record<string, number>
  Issues: { Severity: string; Table: string; LegacyId: number | null; Kind: string; Message: string; /** false once the record was removed or edited after the import */ Open?: boolean }[]
  /** findings that still need attention now */
  OpenIssues?: number
  MissingTablesOrColumns: string[]
}

/** Error carrying ASP.NET validation messages (field → messages). */
export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string[]>
  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${url}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return null as T
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text()
  if (res.status === 401 && !url.startsWith('/admin/')) window.dispatchEvent(new Event('auth-expired'))
  if (!res.ok) {
    const errors: Record<string, string[]> = data?.errors ?? {}
    const first = Object.values(errors)[0]?.[0]
    throw new ApiError(res.status, first ?? data?.detail ?? data?.title ?? `Request failed (${res.status})`, errors)
  }
  return data as T
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body: unknown) => request<T>('POST', url, body),
  put: <T>(url: string, body: unknown) => request<T>('PUT', url, body),
  del: <T>(url: string) => request<T>('DELETE', url),
}

export function qs(params: Record<string, string | number | boolean | undefined | null>) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}
