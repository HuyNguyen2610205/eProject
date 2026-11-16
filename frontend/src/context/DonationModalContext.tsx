import React, { createContext, useContext, useState, useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Campaign, Donation } from '@/types/charity'
import { INITIAL_CAMPAIGNS, CAMPAIGN_ID_TO_CAUSE_ID } from '@/data/initialCharityData'
import { useCausesQuery } from '@/hooks/queries'
import { queryKeys } from '@/constants/queryKeys'

interface DonationModalContextType {
  isDonationModalOpen: boolean
  selectedCampaignId?: string
  initialAmount: number
  campaigns: Campaign[]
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
  const queryClient = useQueryClient()
  const { data: causesData } = useCausesQuery(false)

  const [isDonationModalOpen, setIsDonationModalOpen] = useState(false)
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | undefined>(undefined)
  const [initialAmount, setInitialAmount] = useState<number>(50)
  const [localOverrides, setLocalOverrides] = useState<Record<string, Partial<Campaign>>>({})
  const [donations, setDonations] = useState<Donation[]>([])

  // Số liệu quyên góp (raisedAmount/donorsCount) luôn đồng bộ phản ứng với React Query cache
  const campaigns = useMemo(() => {
    const causeMap = new Map((causesData ?? []).map((c) => [c.id, c]))
    return INITIAL_CAMPAIGNS.map((camp) => {
      let merged = { ...camp }
      const causeId = CAMPAIGN_ID_TO_CAUSE_ID[camp.id]
      if (causeId && causeMap.has(causeId)) {
        const liveCause = causeMap.get(causeId)!
        merged = {
          ...merged,
          raisedAmount: Number(liveCause.totalRaised) || 0,
          donorsCount: Number(liveCause.totalDonationsCount) || 0,
        }
      }
      if (localOverrides[camp.id]) {
        merged = { ...merged, ...localOverrides[camp.id] }
      }
      return merged
    })
  }, [causesData, localOverrides])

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
      setDonations((prev) => [newDonation, ...prev])

      // Invalidate query cache để backend trả về số tiền và lượt quyên góp mới nhất
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
      void queryClient.invalidateQueries({ queryKey: queryKeys.donations.stats })
      void queryClient.invalidateQueries({ queryKey: ['donations'] })
    },
    [queryClient]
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
