import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/services/apiClient'
import { donationService } from '@/services/donationService'
import { adminService } from '@/services/adminService'

describe('Frontend Service Layer', () => {
  it('donationService.getAllCampaigns calls GET /donations/campaigns with includeInactive param', async () => {
    const spy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { success: true, data: [], message: 'OK', errors: [] },
    })

    const res = await donationService.getAllCampaigns(true)

    expect(spy).toHaveBeenCalledWith('/donations/campaigns', {
      params: { includeInactive: true },
    })
    expect(res.success).toBe(true)
    spy.mockRestore()
  })

  it('donationService.trackDonation calls GET /donations/track/:code with token param', async () => {
    const spy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { success: true, data: { transactionCode: 'GD-20261126-0001' }, message: 'OK', errors: [] },
    })

    const res = await donationService.trackDonation('GD-20261126-0001', 'tok-123')

    expect(spy).toHaveBeenCalledWith('/donations/track/GD-20261126-0001', {
      params: { token: 'tok-123' },
    })
    expect(res.data?.transactionCode).toBe('GD-20261126-0001')
    spy.mockRestore()
  })

  it('donationService.rotateTrackingToken calls POST /donations/track/:code/rotate-token without expecting raw token', async () => {
    const spy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: { transactionCode: 'GD-20261126-0001', requestAccepted: true, trackingLinkRequested: true },
        message: 'OK',
        errors: [],
      },
    })

    const res = await donationService.rotateTrackingToken('GD-20261126-0001')

    expect(spy).toHaveBeenCalledWith('/donations/track/GD-20261126-0001/rotate-token')
    expect(res.data?.requestAccepted).toBe(true)
    expect('trackingToken' in (res.data ?? {})).toBe(false)
    spy.mockRestore()
  })

  it('adminService.getPhilanthropistRequests forwards status filter', async () => {
    const spy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { success: true, data: [], message: 'OK', errors: [] },
    })

    await adminService.getPhilanthropistRequests('Pending')

    expect(spy).toHaveBeenCalledWith('/users/philanthropist-requests', {
      params: { status: 'Pending' },
    })
    spy.mockRestore()
  })
})
