import type { Settings } from '../api'

/** A record as served by the generic module engine: field key → value, plus "<refKey>Title" for references and "_title". */
export type Rec = Record<string, unknown>

export interface CertificateIssue {
  id: string
  legacyId: number | null
  serialNo: number
  /** 1 when first issued, +1 each time it was issued again (updated). 0 = from before revisions were kept. */
  revision?: number
  updatedAt?: string
  typeKey: string
  certificateType: string
  sourceModule: string | null
  sourceId: string | null
  party: 'Groom' | 'Bride' | null
  parishionerId: string | null
  familyId: string | null
  name: string
  houseName: string | null
  issueDate: string | null
  signedBy: string | null
  issuedBy: string | null
  receivedBy: string | null
  remarks: string | null
}

export interface CertificateTypeInfo {
  key: string
  name: string
  source: string
  parties: string[] | null
}

export interface MemberBundle {
  person: Rec | null
  /** Register module key → full records linking to the person (each with "_role" = label of the linking field). */
  registers: Record<string, Rec[]>
}

/** GET /api/certificates/{id}: everything a layout needs, read live. */
export interface CertificateBundle {
  certificate: CertificateIssue
  type: CertificateTypeInfo | null
  parish: Settings
  source: Rec | null
  linked: Record<string, Rec | null>
  person: Rec | null
  family: Rec | null
  members: MemberBundle[] | null
}

export interface TemplateProps {
  b: CertificateBundle
  /** The source record (never null when a template is rendered). */
  s: Rec
}
