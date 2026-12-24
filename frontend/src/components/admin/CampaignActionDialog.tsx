import { useTranslation } from 'react-i18next'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCampaignStatusMutation } from '@/components/admin/useCampaignStatus'
import type { CampaignStatusAction, Cause } from '@/types/donation'
import { getCampaignStatus } from '@/campaigns/campaignLifecycle'

export function CampaignActionDialog({ campaign, action, onClose }: {
  campaign: Cause
  action: CampaignStatusAction
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const submitting = useRef(false)
  const titleId = useId()
  const descriptionId = useId()
  const [error, setError] = useState('')
  const mutation = useCampaignStatusMutation()
  const { t } = useTranslation('admin')
  const label = t(`campaignList.action.${action}`)

  // Close while the dialog is still mounted so focus returns to the opener.
  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal?.()
    return () => element?.close?.()
  }, [])

  async function confirm() {
    if (submitting.current) return
    submitting.current = true
    setError('')
    try {
      const result = await mutation.mutateAsync({ id: campaign.id, action, status: getCampaignStatus(campaign) })
      toast.success(result.message)
      onClose()
    } catch (err) {
      setError((axios.isAxiosError(err) && err.response?.data?.message) ||
        (err instanceof Error && !axios.isAxiosError(err) && err.message) ||
        t('campaignList.failed'))
    } finally {
      submitting.current = false
    }
  }

  return (
    <dialog ref={dialog} role="alertdialog" aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={event => { event.preventDefault(); if (!submitting.current) onClose() }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-[#E2D9C8] bg-white p-6 text-stone-800 shadow-lg backdrop:bg-black/40 dark:border-[#28352D] dark:bg-[#1A231E] dark:text-stone-100">
      <h2 id={titleId} className="font-serif text-lg font-bold">{label} “{campaign.name}”?</h2>
      <p id={descriptionId} className="mt-2 text-sm text-stone-600 dark:text-stone-300">{t(`campaignList.consequence.${action}`)}</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>{t('campaignList.cancel')}</Button>
        <Button type="button" variant={action === 'delete' ? 'destructive' : 'default'}
          disabled={mutation.isPending} onClick={() => void confirm()}>
          {mutation.isPending ? t('campaignList.working') : label}
        </Button>
      </div>
    </dialog>
  )
}
