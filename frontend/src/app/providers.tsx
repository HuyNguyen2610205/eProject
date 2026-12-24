import React from 'react'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { queryClient } from './queryClient'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { AuthProvider } from '@/context/AuthContext'
import { DonationModalProvider, useDonationModal } from '@/context/DonationModalContext'
import { DonationModal } from '@/components/donation/DonationModal'
import { Toaster } from '@/components/ui/sonner'

interface AppProvidersProps {
  children: React.ReactNode
}

function GlobalDonationModal() {
  const {
    isDonationModalOpen,
    closeDonationModal,
    campaigns,
    selectedCampaignId,
    initialAmount,
    addDonation,
  } = useDonationModal()

  return (
    <DonationModal
      isOpen={isDonationModalOpen}
      onClose={closeDonationModal}
      campaigns={campaigns}
      initialCampaignId={selectedCampaignId}
      initialAmount={initialAmount}
      onDonationSuccess={addDonation}
    />
  )
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <DonationModalProvider>
              {children}
              <GlobalDonationModal />
              <Toaster />
            </DonationModalProvider>
          </AuthProvider>
        </BrowserRouter>
        {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
