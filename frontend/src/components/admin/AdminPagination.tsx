import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

interface AdminPaginationProps {
  page: number
  totalPages: number
  totalCount: number
  onPageChange: (page: number) => void
  language?: string
  showPageNumbers?: boolean
  summary?: ReactNode
  rangeStart?: number
  rangeEnd?: number
}

type PageItem = number | 'ellipsis-start' | 'ellipsis-end'

function getVisiblePages(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1)
  if (page <= 3) return [1, 2, 3, 4, 'ellipsis-end', totalPages]
  if (page >= totalPages - 2) return [1, 'ellipsis-start', totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  return [1, 'ellipsis-start', page - 1, page, page + 1, 'ellipsis-end', totalPages]
}

export function AdminPagination({
  page,
  totalPages,
  totalCount,
  onPageChange,
  language,
  showPageNumbers = false,
  summary: customSummary,
  rangeStart,
  rangeEnd,
}: AdminPaginationProps) {
  const { t } = useTranslation('admin', { lng: language })
  const safeTotalPages = Math.max(totalPages, 1)
  const summary = customSummary ?? (rangeStart !== undefined && rangeEnd !== undefined
    ? t('campaignList.range', { start: rangeStart, end: rangeEnd, count: totalCount })
    : t('pagination.summary', { page, pages: safeTotalPages, count: totalCount }))

  return (
    <nav aria-label={t('pagination.label')} className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 px-4 py-3 text-sm dark:border-white/10">
      <p className="text-xs text-stone-500 dark:text-stone-400">{summary}</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft aria-hidden="true" className="size-4" /> {t('pagination.previous')}
        </Button>
        {showPageNumbers && getVisiblePages(page, safeTotalPages).map((item) => (
          typeof item === 'number' ? (
            <Button
              key={item}
              type="button"
              variant={item === page ? 'default' : 'ghost'}
              size="sm"
              aria-label={t('campaignList.page', { page: item })}
              aria-current={item === page ? 'page' : undefined}
              onClick={() => onPageChange(item)}
              className={item === page
                ? 'min-w-8 bg-[#1E3F2F] px-2 text-white hover:bg-[#27533E]'
                : 'min-w-8 px-2 text-stone-600 dark:text-stone-300'}
            >
              {item}
            </Button>
          ) : (
            <span key={item} aria-hidden="true" className="flex h-8 items-center px-1 text-stone-400">…</span>
          )
        ))}
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          {t('pagination.next')} <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </nav>
  )
}
