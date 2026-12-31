import { useState } from 'react'
import { TablePagination } from '@mui/material'

/** "All" is sent to the server as this page size (the server's largest). */
export const ALL_ROWS = 100_000
const OPTIONS = [10, 30, 50]
const DEFAULT = 30

/**
 * Rows per page for one list (10 / 30 / 50 / All), remembered on this computer per list.
 * `key` names the list, e.g. "families" or "m:baptisms".
 */
export function usePageSize(key: string): [number, (n: number) => void] {
  const storage = `cdms.pageSize.${key}`
  const [size, setSize] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem(storage))
      return [...OPTIONS, ALL_ROWS].includes(n) ? n : DEFAULT
    } catch { return DEFAULT }
  })
  const set = (n: number) => { setSize(n); try { localStorage.setItem(storage, String(n)) } catch { /* private mode */ } }
  return [size, set]
}

/**
 * The paging bar under every list (kept at the bottom of the window while scrolling): "Rows per page: 10 / 30 / 50 / All" and the page arrows.
 * `page` is 1-based. Changing the rows per page goes back to the first page.
 */
export function Pager({ count, page, size, onPage, onSize }: {
  count: number; page: number; size: number; onPage: (page: number) => void; onSize: (size: number) => void
}) {
  const all = size >= ALL_ROWS
  return (
    <TablePagination component="div" count={count} className="cdms-pager"
      // stays at the bottom of the window while the list scrolls (see .cdms-pager in index.css)
      sx={(t) => ({
        position: 'sticky', bottom: 0, zIndex: 3, borderRadius: '0 0 16px 16px',
        bgcolor: t.palette.mode === 'dark' ? 'rgba(22, 28, 44, 0.94)' : 'rgba(255, 255, 255, 0.94)', backdropFilter: 'blur(10px)',
        borderTop: '1px solid', borderTopColor: 'divider', boxShadow: '0 -8px 18px -14px rgba(20, 25, 60, 0.45)',
      })}
      page={all ? 0 : Math.min(page - 1, Math.max(0, Math.ceil(count / size) - 1))}
      rowsPerPage={all ? -1 : size}
      rowsPerPageOptions={[...OPTIONS, { label: 'All', value: -1 }]}
      labelRowsPerPage="Rows per page"
      onPageChange={(_, p) => onPage(p + 1)}
      onRowsPerPageChange={(e) => { const v = Number(e.target.value); onSize(v === -1 ? ALL_ROWS : v); onPage(1) }} />
  )
}
