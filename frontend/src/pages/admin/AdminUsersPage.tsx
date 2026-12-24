import { useState } from 'react'
import { Download, Search } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingState } from '@/components/common/LoadingState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Input } from '@/components/ui/input'
import { queryKeys } from '@/constants/queryKeys'
import { useAdminUsersQuery, useLockUserMutation, useUnlockUserMutation } from '@/pages/admin/useAdminQuery'
import { useAuth } from '@/context/useAuth'
import { ROUTES } from '@/routes/route-paths'
import { adminService } from '@/services/adminService'
import { AdminUserListItem } from '@/types/admin'
import { downloadAdminCsv } from '@/components/admin/adminCsv'
import { formatDate } from '@/utils/format'

const roles = ['User', 'Philanthropist', 'Admin'] as const
const columns = ['name', 'email', 'roles', 'status', 'createdAt'] as const
const selectStyle = 'rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm dark:border-white/20 dark:bg-[#1A231E]'
type Role = (typeof roles)[number]

function memberStatus(member: AdminUserListItem) {
  if (member.isLockedOut) return 'locked'
  if (!member.isActive) return 'inactive'
  return member.emailConfirmed ? 'active' : 'unverified'
}

export function AdminUsersPage() {
  const { t } = useTranslation('admin', { keyPrefix: 'members' })
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [search, setSearch] = useState('')
  const [lockFilter, setLockFilter] = useState('')
  const [pendingId, setPendingId] = useState('')
  const [exporting, setExporting] = useState(false)
  const filters = { search: search || undefined, isLocked: lockFilter ? lockFilter === 'locked' : undefined }
  const membersParams = { ...filters, page, pageSize: 25 }
  const members = useAdminUsersQuery(membersParams)
  const lockUser = useLockUserMutation()
  const unlockUser = useUnlockUserMutation()

  async function updateMember(member: AdminUserListItem, action: Role | 'lock' | 'unlock') {
    const name = member.fullName || member.email
    const confirmation = action === 'lock' || action === 'unlock'
      ? t(`confirm.${action}`, { name })
      : t('confirm.role', { name, role: t(`roles.${action}`) })
    if (!window.confirm(confirmation)) return

    setPendingId(member.id)
    try {
      const response = action === 'lock'
        ? await lockUser.mutateAsync({ id: member.id })
        : action === 'unlock'
          ? await unlockUser.mutateAsync(member.id)
          : await adminService.assignUserRoles(member.id, [action])
      if (!response.success) throw new Error(response.message)
      if (action !== 'lock' && action !== 'unlock') {
        await queryClient.invalidateQueries({ queryKey: ['users'] })
      } else {
        const refreshed = queryClient.getQueryData<typeof members.data>(queryKeys.users.list(membersParams))
        if (refreshed && page > Math.max(1, refreshed.totalPages)) {
          setPage((currentPage) => currentPage === page ? Math.max(1, refreshed.totalPages) : currentPage)
        }
      }
      toast.success(t('updated', { name }))
    } catch {
      toast.error(t('updateError', { name }))
    } finally {
      setPendingId('')
    }
  }

  async function exportMembers() {
    setExporting(true)
    try {
      const rows: string[][] = [columns.map((column) => t(`columns.${column}`))]
      let nextPage = 1
      let totalPages: number
      do {
        const { data, success, message } = await adminService.getUsers({ ...filters, page: nextPage++, pageSize: 100 })
        if (!success || !data) throw new Error(message)
        totalPages = data.totalPages
        for (const member of data.items) {
          rows.push([member.fullName ?? '', member.email, member.roles.map((role) => t(`roles.${role}`, { defaultValue: role })).join(' / '),
            t(`status.${memberStatus(member)}`), member.createdAt])
        }
      } while (nextPage <= totalPages)
      downloadAdminCsv('members.csv', rows)
    } catch {
      toast.error(t('exportError'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5 p-2 text-ink sm:p-4 lg:p-6 dark:text-cream">
      <div className="flex flex-wrap items-end gap-3">
        <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault()
          setSearch(keyword.trim())
          setPage(1)
        }}>
          <label className="grid gap-1 text-sm" htmlFor="member-search">
            {t('search')}
            <Input id="member-search" value={keyword} maxLength={256} onChange={(event) => setKeyword(event.target.value)} />
          </label>
          <Button type="submit" variant="outline"><Search aria-hidden="true" className="size-4" /> {t('find')}</Button>
        </form>
        <label className="grid gap-1 text-sm" htmlFor="member-lock-filter">
          {t('lockFilter')}
          <select id="member-lock-filter" className={selectStyle} value={lockFilter} onChange={(event) => { setLockFilter(event.target.value); setPage(1) }}>
            <option value="">{t('all')}</option>
            <option value="locked">{t('status.locked')}</option>
            <option value="unlocked">{t('unlocked')}</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Link className={buttonVariants({ variant: 'outline' })} to={ROUTES.ADMIN_PHILANTHROPIST_REQUESTS}>{t('requests')}</Link>
          <Button variant="outline" disabled={exporting || members.isFetching || !members.data?.totalCount} onClick={() => void exportMembers()}>
            <Download aria-hidden="true" className="size-4" /> {exporting ? t('exporting') : t('export')}
          </Button>
        </div>
      </div>

      {members.isError ? (
        <ErrorState message={t('loadError')} onRetry={() => void members.refetch()} />
      ) : members.isPending || members.isPlaceholderData ? (
        <LoadingState />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white dark:border-white/10 dark:bg-[#1A231E]">
          {members.data.items.length ? (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('tableLabel')}>
              <table className="w-full min-w-[46rem] text-left text-sm">
                <thead className="bg-cream/50 dark:bg-white/5">
                  <tr>{([...columns, 'actions'] as const).map((column) => (
                    <th key={column} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{t(`columns.${column}`)}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-ink/10 dark:divide-white/10">
                  {members.data.items.map((member) => {
                    const name = member.fullName || member.email
                    const canUnlock = member.isLockedOut || !member.isActive
                    return (
                      <tr key={member.id}>
                        <td className="px-4 py-3 font-semibold">
                          <p className="min-w-28 break-words">{name}</p>
                          {member.occupation && <p className="text-xs font-normal">{member.occupation}</p>}
                        </td>
                        <td className="min-w-48 max-w-64 px-4 py-3 [overflow-wrap:anywhere]">{member.email}</td>
                        <td className="px-4 py-3">{member.roles.map((role) => t(`roles.${role}`, { defaultValue: role })).join(', ') || '—'}</td>
                        <td className="px-4 py-3"><Badge variant="outline">{t(`status.${memberStatus(member)}`)}</Badge></td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDate(member.createdAt)}</td>
                        <td className="px-4 py-3">
                          {member.id !== user?.userId && (
                            <div className="flex flex-wrap gap-2">
                              <select className={selectStyle} aria-label={t('changeRole', { name })} value="" disabled={!!pendingId}
                                onChange={(event) => void updateMember(member, event.target.value as Role)}>
                                <option value="" disabled>{t('changeRoleLabel')}</option>
                                {roles.map((role) => (
                                  <option key={role} value={role} disabled={member.roles.length === 1 && member.roles[0] === role}>{t(`roles.${role}`)}</option>
                                ))}
                              </select>
                              {(canUnlock || !member.roles.includes('Admin')) && (
                                <Button variant="outline" size="sm" disabled={!!pendingId} onClick={() => void updateMember(member, canUnlock ? 'unlock' : 'lock')}>
                                  {t(canUnlock ? 'unlock' : 'lock')}
                                </Button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="p-8 text-center text-sm">{t('empty')}</p>}
          <AdminPagination page={page} totalPages={members.data.totalPages} totalCount={members.data.totalCount} onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}

export default AdminUsersPage
