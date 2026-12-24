import React from 'react'
import { Link } from 'react-router-dom'
import { Leaf, ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'

const CURRENT_YEAR = new Date().getFullYear()

interface FooterSectionProps {
  newsletterEmail: string
  onNewsletterEmailChange: (val: string) => void
  onNewsletterSubmit: (e: React.FormEvent) => void
}

export function FooterSection({
  newsletterEmail,
  onNewsletterEmailChange,
  onNewsletterSubmit,
}: FooterSectionProps) {
  const { t } = useTranslation('common')
  const currentYear = CURRENT_YEAR

  return (
    <footer className="bg-ink text-white mt-24 font-sans">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 grid md:grid-cols-4 gap-12">
        {/* Col 1: Brand Info & Socials */}
        <div className="md:col-span-1">
          <Link to={ROUTES.HOME} className="flex items-center gap-3 font-bold text-lg">
            <span className="w-9 h-9 rounded-full bg-earth text-white grid place-items-center shrink-0">
              <Leaf className="w-4 h-4" />
            </span>
            <span>Rooted Together</span>
          </Link>
          <p className="text-white/60 text-sm leading-6 mt-5 font-normal">
            {t('brand.footerTagline', {
              defaultValue: 'Growing a kinder, more equitable world—one community at a time.',
            })}
          </p>
          <div className="flex gap-4 mt-6">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="text-white/60 hover:text-earth transition"
              aria-label="Instagram"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
              </svg>
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              className="text-white/60 hover:text-earth transition"
              aria-label="Facebook"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M9 8H6v4h3v12h5V12h3.642L18 8h-4V6.333C14 5.374 14.5 5 15.5 5H18V0h-3.808C10.595 0 9 1.582 9 4.615V8z"/>
              </svg>
            </a>
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noreferrer"
              className="text-white/60 hover:text-earth transition"
              aria-label="Twitter"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            </a>
          </div>
        </div>

        {/* Col 2: Explore / Quick Links */}
        <div>
          <h3 className="font-semibold text-sm tracking-wide text-white">{t('footer.quickLinks', { defaultValue: 'Explore' })}</h3>
          <div className="mt-5 space-y-3 text-sm text-white/60">
            <Link to={ROUTES.ABOUT} className="block hover:text-white transition">
              {t('nav.aboutUs', { defaultValue: 'About Us' })}
            </Link>
            <Link to={ROUTES.CAMPAIGNS} className="block hover:text-white transition">
              {t('nav.campaigns', { defaultValue: 'Campaigns' })}
            </Link>
            <Link to={ROUTES.PROGRAMMES} className="block hover:text-white transition">
              {t('nav.programmes', { defaultValue: 'Volunteer' })}
            </Link>
            <Link to={ROUTES.TRANSPARENCY} className="block hover:text-white transition">
              {t('nav.transparency', { defaultValue: 'Transparency' })}
            </Link>
            <Link to={ROUTES.PARTNERS} className="block hover:text-white transition">
              {t('nav.ourPartners', { defaultValue: 'Partners' })}
            </Link>
          </div>
        </div>

        {/* Col 3: Support & Contact */}
        <div>
          <h3 className="font-semibold text-sm tracking-wide text-white">{t('footer.support', { defaultValue: 'Reach Us' })}</h3>
          <div className="mt-5 space-y-3 text-sm text-white/60">
            <p>inquiries@rootedtogether.org</p>
            <p>+84 (28) 3822 0000</p>
            <p>
              Bitexco Financial Tower<br />
              District 1, Ho Chi Minh City
            </p>
            <Link to={ROUTES.CONTACT} className="inline-block text-earth hover:text-white transition mt-1 font-medium">
              {t('footer.contactUs', { defaultValue: 'Contact Us' })} →
            </Link>
          </div>
        </div>

        {/* Col 4: Stay connected / Newsletter */}
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-sm tracking-wide text-white">{t('footer.newsletterTitle', { defaultValue: 'Stay Connected' })}</h3>
            <span className="px-2 py-0.5 rounded-full bg-earth/20 text-earth text-[10px] font-bold uppercase tracking-wider">
              {t('footer.newsletterComingSoon', { defaultValue: 'Coming Soon' })}
            </span>
          </div>
          <p className="text-sm text-white/60 mt-5 leading-6">
            {t('footer.newsletterDesc', { defaultValue: 'Get monthly stories of community impact and updates on active campaigns.' })}
          </p>
          <form onSubmit={onNewsletterSubmit} className="mt-5 flex border-b border-white/15 pb-2 opacity-60">
            <input
              aria-label="Email address"
              type="email"
              disabled
              value={newsletterEmail}
              onChange={(e) => onNewsletterEmailChange(e.target.value)}
              placeholder={t('footer.newsletterPlaceholder', { defaultValue: 'Enter your email address...' })}
              className="bg-transparent outline-none text-sm w-full placeholder:text-white/40 text-white cursor-not-allowed"
            />
            <button
              type="submit"
              disabled
              className="text-white/40 cursor-not-allowed p-1"
              aria-label="Subscribe (Coming Soon)"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-6 border-t border-white/10 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-white/40 font-normal">
        <span>© {currentYear} Rooted Together • {t('footer.rightsReserved', { defaultValue: 'All rights reserved.' })}</span>
        <div className="flex items-center gap-4">
          <LanguageSwitcher variant="compact" />
          <span>Made with care for people and planet.</span>
        </div>
      </div>
    </footer>
  )
}
