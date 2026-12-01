import React from 'react'
import { useTranslation } from 'react-i18next'
import {
  Phone,
  Mail,
  Send,
  Loader2,
  HelpCircle,
  Sparkles,
} from 'lucide-react'

interface HelpCentreSectionProps {
  contactName: string
  contactEmail: string
  contactSubject: string
  contactMessage: string
  isSubmittingContact: boolean
  onNameChange: (val: string) => void
  onEmailChange: (val: string) => void
  onSubjectChange: (val: string) => void
  onMessageChange: (val: string) => void
  onSubmit: (e: React.FormEvent) => void
}

export function HelpCentreSection({
  contactName,
  contactEmail,
  contactSubject,
  contactMessage,
  isSubmittingContact,
  onNameChange,
  onEmailChange,
  onSubjectChange,
  onMessageChange,
  onSubmit,
}: HelpCentreSectionProps) {
  const { t } = useTranslation('home')

  return (
    <section id="contact" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-inter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        
        {/* Cột trái: Thông tin trợ giúp */}
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{t('contact.badge')}</span>
          </div>

          <h2 className="font-serif text-3xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
            {t('contact.title')}
          </h2>

          <p className="text-base text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
            {t('contact.description')}
          </p>

          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-3.5 p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-[#3A674F] text-[#BCEECF] flex items-center justify-center shrink-0">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-[#57423B] dark:text-[#A1B0A4] tracking-wider uppercase block font-semibold">{t('contact.hotlineLabel')}</span>
                <span className="text-sm font-bold text-[#171D18] dark:text-[#ECF2EA]">{t('contact.hotline')}</span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-[#3A674F] text-[#BCEECF] flex items-center justify-center shrink-0">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-[#57423B] dark:text-[#A1B0A4] tracking-wider uppercase block font-semibold">{t('contact.emailLabel')}</span>
                <span className="text-sm font-bold text-[#171D18] dark:text-[#ECF2EA]">{t('contact.email')}</span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-[#3A674F] text-[#BCEECF] flex items-center justify-center shrink-0">
                <HelpCircle className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-[#57423B] dark:text-[#A1B0A4] tracking-wider uppercase block font-semibold">{t('contact.responseTimeLabel')}</span>
                <span className="text-sm font-bold text-[#171D18] dark:text-[#ECF2EA]">{t('contact.responseTime')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải: Form gửi thắc mắc liên hệ */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-8 shadow-xs">
            <div className="text-center pb-4 mb-6 border-b border-[#DEC0B7] dark:border-[#2C362F]">
              <span className="text-xs text-[#9F3C16] dark:text-[#FFB59C] font-bold tracking-wider uppercase block mb-1">
                {t('contact.formBadge')}
              </span>
              <h3 className="font-serif text-2xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
                {t('contact.formTitle')}
              </h3>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contactName" className="block text-xs font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1 tracking-wider uppercase">
                    {t('contact.nameLabel')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="contactName"
                    type="text"
                    placeholder={t('contact.namePlaceholder')}
                    value={contactName}
                    onChange={(e) => onNameChange(e.target.value)}
                    disabled={isSubmittingContact}
                    className="w-full rounded-xl border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] px-3.5 py-2.5 text-sm text-[#171D18] dark:text-[#ECF2EA] focus:border-[#9F3C16] focus:outline-none focus:ring-1 focus:ring-[#9F3C16]"
                  />
                </div>

                <div>
                  <label htmlFor="contactEmail" className="block text-xs font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1 tracking-wider uppercase">
                    {t('contact.emailLabel')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="contactEmail"
                    type="email"
                    placeholder={t('contact.emailPlaceholder')}
                    value={contactEmail}
                    onChange={(e) => onEmailChange(e.target.value)}
                    disabled={isSubmittingContact}
                    className="w-full rounded-xl border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] px-3.5 py-2.5 text-sm text-[#171D18] dark:text-[#ECF2EA] focus:border-[#9F3C16] focus:outline-none focus:ring-1 focus:ring-[#9F3C16]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contactSubject" className="block text-xs font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1 tracking-wider uppercase">
                  {t('contact.subjectLabel')} <span className="text-red-500">*</span>
                </label>
                <input
                  id="contactSubject"
                  type="text"
                  placeholder={t('contact.subjectPlaceholder')}
                  value={contactSubject}
                  onChange={(e) => onSubjectChange(e.target.value)}
                  disabled={isSubmittingContact}
                  className="w-full rounded-xl border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] px-3.5 py-2.5 text-sm text-[#171D18] dark:text-[#ECF2EA] focus:border-[#9F3C16] focus:outline-none focus:ring-1 focus:ring-[#9F3C16]"
                />
              </div>

              <div>
                <label htmlFor="contactMessage" className="block text-xs font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1 tracking-wider uppercase">
                  {t('contact.messageLabel')} <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="contactMessage"
                  rows={4}
                  placeholder={t('contact.messagePlaceholder')}
                  value={contactMessage}
                  onChange={(e) => onMessageChange(e.target.value)}
                  disabled={isSubmittingContact}
                  className="w-full rounded-xl border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] px-3.5 py-2.5 text-sm text-[#171D18] dark:text-[#ECF2EA] focus:border-[#9F3C16] focus:outline-none focus:ring-1 focus:ring-[#9F3C16] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingContact}
                className="w-full py-3.5 bg-[#9F3C16] hover:bg-[#BF542C] text-white font-bold text-xs tracking-wider uppercase rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                {isSubmittingContact ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                    <span>{t('contact.submitting')}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 text-white" />
                    <span>{t('contact.submit')}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

      </div>
    </section>
  )
}
