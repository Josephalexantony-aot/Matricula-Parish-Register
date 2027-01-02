import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import ModuleList, { type ExtraColumn } from './ModuleList'

const HIDE = ['registrationNo']   // not needed in the list (Jan 2027); still on the entry and its certificates

/** The Marriage Register list: without the registration No., with the couple's phone numbers after the place of marriage. */
export default function MarriagesPage() {
  const phones = useQuery({ queryKey: ['marriage-phones'], queryFn: () => api.get<Record<string, string>>('/reports/marriage-phones') })
  const columns: ExtraColumn[] = [{
    key: 'phones', label: 'Phone numbers', after: 'placeOfMarriage',
    render: (r) => phones.data?.[String(r.id)] ?? '',
  }]
  return <ModuleList moduleKey="marriages" hideColumns={HIDE} extraColumns={columns} />
}
