import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { MailPlus, Send, X, Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/useAuth'
import { useModalDismiss } from '@/hooks/useModalDismiss'
import { contentService } from '@/services/contentService'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'

interface InviteFriendModalProps {
  isOpen: boolean
  onClose: () => void
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_MESSAGE_LENGTH = 500

export const InviteFriendModal: React.FC<InviteFriendModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null
  return <InviteFriendDialog onClose={onClose} />
}

const InviteFriendDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t, i18n } = useTranslation('common')
  const isVi = i18n?.language?.startsWith('vi') ?? true
  const { user } = useAuth()
  useModalDismiss(true, onClose)

  const [recipientEmail, setRecipientEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const cleanEmail = recipientEmail.trim().toLowerCase()
    const cleanMessage = message.trim()

    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      setError(t('inviteFriend.invalidEmail', { defaultValue: 'Vui lòng nhập địa chỉ email người nhận hợp lệ.' }))
      return
    }

    if (user?.email && cleanEmail === user.email.trim().toLowerCase()) {
      setError(t('inviteFriend.selfInviteError', { defaultValue: 'Bạn không thể tự gửi lời mời đến chính địa chỉ email của mình.' }))
      return
    }

    if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
      setError(t('inviteFriend.messageTooLong', { defaultValue: 'Lời nhắn không được vượt quá 500 ký tự.' }))
      return
    }

    setIsSubmitting(true)
    try {
      const response = await contentService.sendFriendInvitation({
        recipientEmail: cleanEmail,
        message: cleanMessage || undefined,
      })

      if (!response.success) {
        setError(response.message || t('inviteFriend.genericError', { defaultValue: 'Không thể gửi lời mời lúc này.' }))
        return
      }

      toast.success(response.message || t('inviteFriend.successToast', { defaultValue: 'Đã gửi lời mời kết nối tới bạn của bạn!' }))
      onClose()
    } catch (err: unknown) {
      const rateLimitMessage = getRateLimitErrorMessage(err, isVi)
      if (rateLimitMessage) {
        setError(rateLimitMessage)
        return
      }
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { message?: string; errors?: string[] } | undefined
        const msg = data?.errors?.[0] || data?.message
        setError(msg || t('inviteFriend.genericError', { defaultValue: 'Không thể gửi lời mời lúc này.' }))
      } else {
        setError(t('inviteFriend.genericError', { defaultValue: 'Không thể gửi lời mời lúc này.' }))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-friend-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-sage/80 dark:border-[#2C362F] bg-cream dark:bg-[#18221D] p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('actions.close', { defaultValue: 'Đóng' })}
          className="absolute top-4 right-4 p-2 rounded-full text-ink/50 hover:text-ink hover:bg-sage/40 dark:text-cream/60 dark:hover:text-cream dark:hover:bg-white/10 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <span className="w-11 h-11 rounded-2xl bg-forest/15 dark:bg-leaf/15 text-forest dark:text-leaf grid place-items-center shrink-0">
            <MailPlus className="w-5 h-5" />
          </span>
          <div>
            <h2
              id="invite-friend-modal-title"
              className="font-serif text-xl font-bold text-ink dark:text-cream"
            >
              {t('inviteFriend.title', { defaultValue: 'Mời bạn bè đồng hành' })}
            </h2>
            <p className="text-xs text-ink/65 dark:text-cream/65 mt-0.5">
              {t('inviteFriend.subtitle', { defaultValue: 'Lan tỏa yêu thương và kết nối cộng đồng Rooted Together.' })}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="invite-recipient-email"
              className="block text-xs font-semibold text-ink/80 dark:text-cream/85 mb-1.5"
            >
              {t('inviteFriend.emailLabel', { defaultValue: 'Email bạn bè' })} *
            </label>
            <input
              id="invite-recipient-email"
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder={t('inviteFriend.emailPlaceholder', { defaultValue: 'friend@example.com' })}
              className="w-full rounded-xl border border-sage dark:border-[#2C362F] bg-white dark:bg-[#111915] px-3.5 py-2.5 text-sm text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 focus:outline-none focus:ring-2 focus:ring-forest/40"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="invite-personal-message"
                className="block text-xs font-semibold text-ink/80 dark:text-cream/85"
              >
                {t('inviteFriend.messageLabel', { defaultValue: 'Lời nhắn cá nhân (tùy chọn)' })}
              </label>
              <span className="text-[11px] text-ink/50 dark:text-cream/50">
                {message.length}/{MAX_MESSAGE_LENGTH}
              </span>
            </div>
            <textarea
              id="invite-personal-message"
              rows={3}
              maxLength={MAX_MESSAGE_LENGTH}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('inviteFriend.messagePlaceholder', {
                defaultValue: 'Hãy cùng mình tham gia ủng hộ các chiến dịch ý nghĩa trên Give-AID nhé!',
              })}
              className="w-full rounded-xl border border-sage dark:border-[#2C362F] bg-white dark:bg-[#111915] px-3.5 py-2.5 text-sm text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 focus:outline-none focus:ring-2 focus:ring-forest/40 resize-none"
              disabled={isSubmitting}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-full border border-sage dark:border-[#2C362F] px-4 py-2 text-xs font-semibold text-ink/75 dark:text-cream/80 hover:bg-sage/40 dark:hover:bg-white/5 transition-colors"
            >
              {t('actions.cancel', { defaultValue: 'Hủy bỏ' })}
            </button>
            <button
              id="invite-submit-btn"
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-full bg-forest hover:bg-ink text-white px-5 py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                {isSubmitting
                  ? t('inviteFriend.sending', { defaultValue: 'Đang gửi...' })
                  : t('inviteFriend.submit', { defaultValue: 'Gửi lời mời' })}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
