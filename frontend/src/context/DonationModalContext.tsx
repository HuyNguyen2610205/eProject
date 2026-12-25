import { useTranslation } from 'react-i18next'
import React, { createContext, useContext, useState, useCallback, useMemo } from 'react'
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/useAuth'
import { Campaign, Donation } from '@/types/charity'
import { useCausesQuery } from '@/campaigns/useCausesQuery'
import { queryKeys } from '@/constants/queryKeys'
import { mapCauseToCampaignViewModel } from '@/campaigns/campaignAdapter'

interface DonationModalContextType {
  isDonationModalOpen: boolean
  selectedCampaignId?: string
  initialAmount: number
  campaigns: Campaign[]
  distinctDonors?: number
  isLoadingCampaigns: boolean
  isCampaignsError: boolean
  donations: Donation[]
  openDonationModal: (campaignId?: string, amount?: number) => void
  closeDonationModal: () => void
  addDonation: (newDonation: Donation) => void
  toggleCampaignStatus: (campaignId: string) => void
  addCampaign: (newCampaign: Campaign) => void
  refreshCampaigns: () => Promise<void>
}

export const DonationModalContext = createContext<DonationModalContextType | undefined>(undefined)

export function DonationModalProvider({ children }: { children: React.ReactNode }) {
  const { i18n } = useTranslation()
  const queryClient = useQueryClient()
  const { data: causesData, distinctDonors, isLoading: isLoadingCampaigns, isError: isCampaignsError } = useCausesQuery(false)

  const [isDonationModalOpen, setIsDonationModalOpen] = useState(false)
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | undefined>(undefined)
  const [initialAmount, setInitialAmount] = useState<number>(50)
  const [localOverrides, setLocalOverrides] = useState<Record<string, Partial<Campaign>>>({})
  const { user } = useAuth()
  // These local confirmations feed the campaign story and must end with the session.
  const recentKey = useMemo(() => ['donations', 'session', user?.userId] as const, [user?.userId])
  const { data: donations = [] } = useQuery<Donation[]>({
    queryKey: recentKey,
    queryFn: skipToken,
    initialData: [],
    meta: { accountScoped: true },
    gcTime: 0,
  })

  // BIZ-F01: Nguồn dữ liệu chính duy nhất từ Backend API (/api/donations/campaigns)
  const campaigns = useMemo(() => {
    return (causesData ?? []).map((cause) => {
      const mapped = mapCauseToCampaignViewModel(cause, i18n.language)
      if (localOverrides[mapped.id]) {
        return { ...mapped, ...localOverrides[mapped.id] }
      }
      return mapped
    })
  }, [causesData, localOverrides, i18n.language])

  const refreshCampaigns = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
  }, [queryClient])

  const openDonationModal = useCallback((campaignId?: string, amount = 50) => {
    setSelectedCampaignId(campaignId)
    setInitialAmount(amount)
    setIsDonationModalOpen(true)
  }, [])

  const closeDonationModal = useCallback(() => {
    setIsDonationModalOpen(false)
  }, [])

  const addDonation = useCallback(
    (newDonation: Donation) => {
      queryClient.setQueryData<Donation[]>(recentKey, (prev = []) => [newDonation, ...prev])

      // Invalidate query cache để backend trả về số tiền và lượt quyên góp mới nhất
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
      void queryClient.invalidateQueries({ queryKey: queryKeys.donations.stats })
      void queryClient.invalidateQueries({ queryKey: ['donations'] })
    },
    [queryClient, recentKey]
  )

  const toggleCampaignStatus = useCallback((campaignId: string) => {
    setLocalOverrides((prev) => {
      const current = prev[campaignId]?.status ?? 'active'
      return {
        ...prev,
        [campaignId]: {
          ...prev[campaignId],
          status: current === 'active' ? 'paused' : 'active',
        },
      }
    })
  }, [])

  const addCampaign = useCallback((newCampaign: Campaign) => {
    setLocalOverrides((prev) => ({
      ...prev,
      [newCampaign.id]: newCampaign,
    }))
  }, [])

  return (
    <DonationModalContext.Provider
      value={{
        isDonationModalOpen,
        selectedCampaignId,
        initialAmount,
        campaigns,
        distinctDonors,
        isLoadingCampaigns,
        isCampaignsError,
        donations,
        openDonationModal,
        closeDonationModal,
        addDonation,
        toggleCampaignStatus,
        addCampaign,
        refreshCampaigns,
      }}
    >
      {children}
    </DonationModalContext.Provider>
  )
}

export function useDonationModal() {
  const context = useContext(DonationModalContext)
  if (!context) {
    throw new Error('useDonationModal must be used within a DonationModalProvider')
  }
  return context
}
