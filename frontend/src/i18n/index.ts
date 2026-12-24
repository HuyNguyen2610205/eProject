import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

// Vietnamese resources
import viCommon from './locales/vi/common.json'
import viAdmin from './locales/vi/admin.json'
import viHome from './locales/vi/home.json'
import viCampaigns from './locales/vi/campaigns.json'
import viPages from './locales/vi/pages.json'
import viAuth from './locales/vi/auth.json'
import viDonate from './locales/vi/donate.json'
import viProfile from './locales/vi/profile.json'
import viErrors from './locales/vi/errors.json'

// English resources
import enCommon from './locales/en/common.json'
import enAdmin from './locales/en/admin.json'
import enHome from './locales/en/home.json'
import enCampaigns from './locales/en/campaigns.json'
import enPages from './locales/en/pages.json'
import enAuth from './locales/en/auth.json'
import enDonate from './locales/en/donate.json'
import enProfile from './locales/en/profile.json'
import enErrors from './locales/en/errors.json'

export const defaultNS = 'common'
export const resources = {
  vi: {
    common: viCommon,
    admin: viAdmin,
    home: viHome,
    campaigns: viCampaigns,
    pages: viPages,
    auth: viAuth,
    donate: viDonate,
    profile: viProfile,
    errors: viErrors,
  },
  en: {
    common: enCommon,
    admin: enAdmin,
    home: enHome,
    campaigns: enCampaigns,
    pages: enPages,
    auth: enAuth,
    donate: enDonate,
    profile: enProfile,
    errors: enErrors,
  },
} as const

const initialLanguage =
  (typeof window !== 'undefined' ? localStorage.getItem('rooted_together_language') : null) || 'vi'

function syncDocumentLanguage(language: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = language
}

syncDocumentLanguage(initialLanguage)
i18n.on('languageChanged', syncDocumentLanguage)

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: initialLanguage,
    fallbackLng: 'vi',
    defaultNS,
    ns: ['common', 'admin', 'home', 'campaigns', 'pages', 'auth', 'donate', 'profile', 'errors'],
    interpolation: {
      escapeValue: false, // React already escapes XSS
    },
    detection: {
      order: ['localStorage'],
      caches: ['localStorage'],
      lookupLocalStorage: 'rooted_together_language',
    },
  })

export default i18n
