import { Link } from 'react-router-dom'
import { useCampaignStatusHistoryQuery } from '@/components/admin/useCampaignStatus'
import { ROUTES } from '@/routes/route-paths'
import type { Cause } from '@/types/donation'
import { campaignActionLabels, campaignStatusLabels, getCampaignStatus } from '@/campaigns/campaignLifecycle'

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'USD' })
const historyLabels: Record<string, string> = {
  ...campaignActionLabels, create: 'Tạo chiến dịch', migration: 'Chuyển đổi dữ liệu', submit: 'Gửi duyệt',
}

export function CampaignReadOnly({ campaign, report }: { campaign: Cause; report: boolean }) {
  const history = useCampaignStatusHistoryQuery(campaign.id)
  const status = getCampaignStatus(campaign)
  const date = (value?: string | null) => value
    ? new Date(value.length === 10 ? value + 'T00:00:00Z' : value).toLocaleDateString('vi-VN', { timeZone: 'UTC' })
    : 'Chưa đặt'

  return (
    <section className="mx-auto max-w-4xl space-y-6 p-4 text-ink sm:p-6 dark:text-cream">
      <Link to={ROUTES.ADMIN_CAMPAIGNS} className="text-sm font-semibold underline">Quay lại danh sách</Link>
      <header className="rounded-2xl border border-sage/60 bg-white p-6 dark:border-white/10 dark:bg-[#1A231E]">
        <p className="text-sm">{report ? 'Báo cáo chiến dịch' : 'Chi tiết chiến dịch'} · {campaignStatusLabels[status]}</p>
        <h1 className="mt-2 break-words font-serif text-3xl font-bold">{campaign.name}</h1>
        {status === 'COMPLETED' && campaign.isVisible !== false && (
          <Link to={`/campaigns/${campaign.slug}`} className="mt-3 inline-block text-sm font-semibold underline">Xem trang công khai</Link>
        )}
      </header>
      <dl className="grid grid-cols-1 gap-4 rounded-2xl border border-sage/60 bg-white p-6 sm:grid-cols-2 dark:border-white/10 dark:bg-[#1A231E]">
        <div><dt>Mục tiêu gây quỹ</dt><dd className="font-bold">{money.format(campaign.fundingGoal ?? 0)}</dd></div>
        <div><dt>Đã huy động</dt><dd className="font-bold">{money.format(campaign.totalRaised)}</dd></div>
        <div><dt>Giao dịch thành công</dt><dd className="font-bold">{campaign.totalDonationsCount}</dd></div>
        <div><dt>Người quyên góp</dt><dd className="font-bold">{campaign.distinctDonors ?? 0}</dd></div>
        <div><dt>Ngày bắt đầu</dt><dd>{date(campaign.startDate)}</dd></div>
        <div><dt>Ngày kết thúc</dt><dd>{date(campaign.endDate)}</dd></div>
      </dl>
      {!report && (
        <section className="space-y-3 rounded-2xl border border-sage/60 bg-white p-6 dark:border-white/10 dark:bg-[#1A231E]">
          <h2 className="font-serif text-xl font-bold">Thông tin chiến dịch</h2>
          {campaign.imageUrl && <img src={campaign.imageUrl} alt="" className="max-h-64 rounded-lg object-cover" />}
          <p className="whitespace-pre-wrap break-words">{campaign.description || 'Chưa có mô tả.'}</p>
        </section>
      )}
      <section className="rounded-2xl border border-sage/60 bg-white p-6 dark:border-white/10 dark:bg-[#1A231E]">
        <h2 className="font-serif text-xl font-bold">Lịch sử trạng thái</h2>
        {history.isPending && <p role="status" className="mt-2">Đang tải lịch sử…</p>}
        {history.isError && <p role="alert" className="mt-2">Không tải được lịch sử. <button type="button" className="underline" onClick={() => void history.refetch()}>Thử lại</button></p>}
        {history.data?.length === 0 && <p className="mt-2">Chưa có thay đổi được ghi nhận.</p>}
        {history.data && history.data.length > 0 && (
          <ol className="mt-3 space-y-3">
            {history.data.map(item => (
              <li key={item.id} className="flex flex-wrap justify-between gap-2 border-t border-ink/10 pt-2 text-sm dark:border-white/10">
                <span>{historyLabels[item.action] ?? 'Thay đổi trạng thái'} · {item.newStatus ? campaignStatusLabels[item.newStatus] : 'Đã xóa'}</span>
                <time dateTime={item.changedAt}>{new Date(item.changedAt.endsWith('Z') ? item.changedAt : item.changedAt + 'Z').toLocaleString('vi-VN')}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  )
}
