import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, type FamilyDetail } from './api'

/**
 * A member's Phone No. follows the family's phone number when it is left empty: on New member and on Edit, choosing (or
 * changing) the family fills an empty Phone No. from the family. A number typed by the user is never replaced.
 */
export function useFamilyPhone(values: Record<string, unknown>, set: (phone: string) => void) {
  const familyId = (values.familyId as string | null | undefined) || null
  const family = useQuery({ queryKey: ['family', familyId], queryFn: () => api.get<FamilyDetail>(`/families/${familyId}`), enabled: !!familyId })
  const filled = useRef<string | null>(null)   // the number this hook put in (so a later family change may replace it)
  const familyPhone = family.data?.id === familyId ? family.data?.phone?.trim() || null : null
  useEffect(() => {
    if (!familyPhone) return
    const current = (values.phone as string | null | undefined)?.trim() || ''
    if (current === '' || current === filled.current) {
      if (current !== familyPhone) set(familyPhone)
      filled.current = familyPhone
    }
  }, [familyPhone]) // eslint-disable-line react-hooks/exhaustive-deps
}
