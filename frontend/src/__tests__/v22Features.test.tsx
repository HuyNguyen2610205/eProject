import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import axios, { AxiosError, AxiosHeaders } from 'axios'
import { useDonationIdempotencyKey } from '@/hooks/useDonationIdempotencyKey'
import { InviteFriendModal } from '@/components/common/InviteFriendModal'
import { DonationTrackPage } from '@/pages/DonationTrackPage'
import { contentService } from '@/services/contentService'
import { donationService } from '@/services/donationService'
import { apiClient } from '@/services/apiClient'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'
import { AuthContext, AuthContextType } from '@/context/auth-context-def'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-i18next')>()
  return {
    ...actual,
    useTranslation: () => ({
      t: (_key: string, opts?: { defaultValue?: string }) => opts?.defaultValue ?? _key,
      i18n: { language: 'vi' },
    }),
  }
})

function createMockAuth(email = 'sender@example.com'): AuthContextType {
  return {
    user: {
      userId: 'user-1',
      id: 'user-1',
      email,
      fullName: 'Sender User',
      roles: ['User'],
      permissions: [],
    },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshProfile: vi.fn(),
    updateUser: vi.fn(),
  }
}

describe('Give-AID v2.2 & v2.3 Frontend Features', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    window.sessionStorage.clear()
  })

  it('useDonationIdempotencyKey persists key+hash in sessionStorage (zero PII/PAN), covers v2 fields, and uses Web Crypto', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random must not be used for idempotency keys')
    })

    const basePayload = {
      causeId: 1,
      amount: 50,
      donorName: 'Nguyen Van A',
      donorEmail: '  Donor@Example.com ',
      donorPhone: '0901234567',
      notes: 'Clean water note',
      paymentMethod: 'card',
      cardLastFour: '4242',
    }

    const firstRender = renderHook(() => useDonationIdempotencyKey('test-donate'))

    let firstKey = ''
    let retryKey = ''
    act(() => {
      firstKey = firstRender.result.current.getOrCreateKey(basePayload)
      retryKey = firstRender.result.current.getOrCreateKey({
        ...basePayload,
        donorEmail: 'donor@example.com',
      })
    })
    expect(retryKey).toBe(firstKey)
    expect(firstKey).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)

    // Verify sessionStorage persists ONLY { key, signatureHash } and ZERO PII/PAN/CVV
    const storedRaw = window.sessionStorage.getItem('giveaid.donation.idempotency.v2.test-donate')
    expect(storedRaw).toBeTruthy()
    expect(storedRaw).not.toContain('donor@example.com')
    expect(storedRaw).not.toContain('Nguyen Van A')
    expect(storedRaw).not.toContain('0901234567')
    expect(storedRaw).not.toContain('Clean water note')
    expect(storedRaw).not.toContain('4242')

    // Remounting (simulating page reload) restores the EXACT same key for identical intent
    firstRender.unmount()
    const remounted = renderHook(() => useDonationIdempotencyKey('test-donate'))
    let restoredKey = ''
    act(() => {
      restoredKey = remounted.result.current.getOrCreateKey(basePayload)
    })
    expect(restoredKey).toBe(firstKey)

    // Changing donorPhone or notes or donorName or amount MUST rotate the key (matches backend canonical v2)
    let phoneChangedKey = ''
    let notesChangedKey = ''
    act(() => {
      phoneChangedKey = remounted.result.current.getOrCreateKey({ ...basePayload, donorPhone: '0999888777' })
      notesChangedKey = remounted.result.current.getOrCreateKey({ ...basePayload, notes: 'Changed note' })
    })
    expect(phoneChangedKey).not.toBe(firstKey)
    expect(notesChangedKey).not.toBe(phoneChangedKey)

    let afterResetKey = ''
    act(() => {
      remounted.result.current.resetKey()
      expect(window.sessionStorage.getItem('giveaid.donation.idempotency.v2.test-donate')).toBeNull()
      afterResetKey = remounted.result.current.getOrCreateKey(basePayload)
    })
    expect(afterResetKey).not.toBe(firstKey)
    mathRandomSpy.mockRestore()
  })

  it('InviteFriendModal blocks self-invitation and submits valid invitation via contentService', async () => {
    const sendSpy = vi.spyOn(contentService, 'sendFriendInvitation').mockResolvedValueOnce({
      success: true,
      message: 'Sent OK',
      errors: [],
      data: {
        id: 10,
        senderName: 'Sender User',
        recipientEmail: 'friend@example.com',
        message: 'Join me!',
        status: 'Queued',
        sentAt: new Date().toISOString(),
      },
    })
    const onClose = vi.fn()

    render(
      <MemoryRouter>
        <AuthContext.Provider value={createMockAuth('sender@example.com')}>
          <InviteFriendModal isOpen={true} onClose={onClose} />
        </AuthContext.Provider>
      </MemoryRouter>
    )

    const emailInput = screen.getByLabelText(/Email bạn bè/i)
    const messageInput = screen.getByLabelText(/Lời nhắn cá nhân/i)
    const submitBtn = screen.getByRole('button', { name: /Gửi lời mời/i })

    // 1. Self-invite must show inline alert and NOT call API
    fireEvent.change(emailInput, { target: { value: 'SENDER@example.com' } })
    fireEvent.click(submitBtn)

    expect(screen.getByRole('alert').textContent).toContain('chính địa chỉ email')
    expect(sendSpy).not.toHaveBeenCalled()

    // 2. Valid invite sends normalized payload and closes modal
    fireEvent.change(emailInput, { target: { value: '  Friend@Example.com ' } })
    fireEvent.change(messageInput, { target: { value: 'Join me!' } })
    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith({
        recipientEmail: 'friend@example.com',
        message: 'Join me!',
      })
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  it('HTTP 429 with Retry-After header is never auto-retried by apiClient and surfaces Retry-After seconds cleanly', async () => {
    const adapterCalls = vi.fn().mockResolvedValue({
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'retry-after': '42', 'content-type': 'application/json' },
      data: { success: false, message: 'Rate limited', errors: ['RATE_LIMITED'] },
      config: { headers: new AxiosHeaders() },
    })

    // Ensure response interceptor rejects HTTP 429 on first attempt (zero automatic retries)
    const trackErr = new AxiosError(
      'Too Many Requests',
      'ERR_BAD_REQUEST',
      { headers: new AxiosHeaders() },
      null,
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'retry-after': '42' },
        config: { headers: new AxiosHeaders() },
        data: { success: false, message: 'Rate limited', errors: ['RATE_LIMITED'] },
      }
    )

    expect(getRateLimitErrorMessage(trackErr, true)).toContain('42 giây')
    expect(getRateLimitErrorMessage(trackErr, false)).toContain('42 seconds')

    const originalAdapter = apiClient.defaults.adapter
    apiClient.defaults.adapter = async () => {
      const res = await adapterCalls()
      throw new AxiosError('Too Many Requests', 'ERR_BAD_REQUEST', res.config, null, res)
    }

    try {
      await expect(donationService.trackDonation('GD-20261201-000001')).rejects.toMatchObject({
        response: { status: 429 },
      })
      expect(adapterCalls).toHaveBeenCalledTimes(1)
    } finally {
      apiClient.defaults.adapter = originalAdapter
    }

    // DonationTrackPage renders the extracted Retry-After seconds without looping retries
    const trackSpy = vi.spyOn(donationService, 'trackDonation').mockRejectedValueOnce(trackErr)
    render(
      <MemoryRouter>
        <DonationTrackPage />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText(/Mã giao dịch/i), { target: { value: 'GD-20261201-000001' } })
    fireEvent.submit(screen.getByRole('button', { name: /Tra cứu giao dịch/i }).closest('form')!)

    await waitFor(() => {
      expect(screen.getByText(/42 giây/)).toBeTruthy()
    })
    expect(trackSpy).toHaveBeenCalledTimes(1)
    expect(axios.isAxiosError(trackErr)).toBe(true)
  })
})
