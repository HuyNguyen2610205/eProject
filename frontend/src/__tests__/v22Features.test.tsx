import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useDonationIdempotencyKey } from '@/hooks/useDonationIdempotencyKey'
import { InviteFriendModal } from '@/components/common/InviteFriendModal'
import { contentService } from '@/services/contentService'
import { AuthContext, AuthContextType } from '@/context/auth-context-def'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, opts?: { defaultValue?: string }) => opts?.defaultValue ?? _key,
  }),
}))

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

describe('Give-AID v2.2 Frontend Features', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('useDonationIdempotencyKey reuses key on retry, rotates on intent change, and clears on reset', () => {
    const { result } = renderHook(() => useDonationIdempotencyKey())

    let firstKey = ''
    let retryKey = ''
    act(() => {
      firstKey = result.current.getOrCreateKey({
        causeId: 1,
        amount: 50,
        donorEmail: '  Donor@Example.com ',
        paymentMethod: 'card',
        cardLastFour: '4242',
      })
      retryKey = result.current.getOrCreateKey({
        causeId: 1,
        amount: 50,
        donorEmail: 'donor@example.com',
        paymentMethod: 'card',
        cardLastFour: '4242',
      })
    })
    expect(retryKey).toBe(firstKey)

    let changedAmountKey = ''
    act(() => {
      changedAmountKey = result.current.getOrCreateKey({
        causeId: 1,
        amount: 100,
        donorEmail: 'donor@example.com',
        paymentMethod: 'card',
        cardLastFour: '4242',
      })
    })
    expect(changedAmountKey).not.toBe(firstKey)

    let afterResetKey = ''
    act(() => {
      result.current.resetKey()
      afterResetKey = result.current.getOrCreateKey({
        causeId: 1,
        amount: 100,
        donorEmail: 'donor@example.com',
        paymentMethod: 'card',
        cardLastFour: '4242',
      })
    })
    expect(afterResetKey).not.toBe(changedAmountKey)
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
})
