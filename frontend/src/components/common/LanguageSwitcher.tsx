import { useTranslation } from 'react-i18next'
import { Globe } from 'lucide-react'
import { cn } from '@/utils/cn'

interface LanguageSwitcherProps {
  className?: string
  variant?: 'header' | 'compact' | 'footer'
}

export function LanguageSwitcher({ className, variant = 'header' }: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation('common')
  const currentLang = i18n.language?.startsWith('en') ? 'en' : 'vi'

  const setLanguage = (lang: 'vi' | 'en') => {
    if (currentLang === lang) return
    try {
      localStorage.setItem('rooted_together_language', lang)
    } catch {
      // ignore storage access errors
    }
    void i18n.changeLanguage(lang)
    document.documentElement.lang = lang
  }

  const toggleLanguage = () => {
    const nextLang = currentLang === 'vi' ? 'en' : 'vi'
    setLanguage(nextLang)
  }

  if (variant === 'compact') {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-sans font-semibold tracking-wide',
          'border border-sage/80 dark:border-white/15 bg-white/90 dark:bg-white/10 backdrop-blur-xs',
          'shadow-xs transition-all select-none',
          className
        )}
        role="group"
        aria-label={t('language.switchTitle', { defaultValue: 'Chuyển đổi ngôn ngữ' })}
      >
        <button
          type="button"
          onClick={toggleLanguage}
          className="w-5 h-5 rounded-full flex items-center justify-center text-forest dark:text-leaf shrink-0 hover:opacity-80 transition cursor-pointer"
          title={t('language.switchTitle', { defaultValue: 'Chuyển đổi ngôn ngữ' })}
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setLanguage('vi')}
            className={cn(
              'px-2 py-0.5 rounded-full text-[11px] font-bold tracking-wider transition-all cursor-pointer',
              currentLang === 'vi'
                ? 'bg-forest text-white shadow-xs'
                : 'text-ink/60 dark:text-white/70 hover:text-forest dark:hover:text-leaf'
            )}
            aria-pressed={currentLang === 'vi'}
          >
            VI
          </button>

          <span className="text-ink/20 dark:text-white/20 text-[10px] select-none">/</span>

          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={cn(
              'px-2 py-0.5 rounded-full text-[11px] font-bold tracking-wider transition-all cursor-pointer',
              currentLang === 'en'
                ? 'bg-forest text-white shadow-xs'
                : 'text-ink/60 dark:text-white/70 hover:text-forest dark:hover:text-leaf'
            )}
            aria-pressed={currentLang === 'en'}
          >
            EN
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 p-1 h-10 min-h-[40px] rounded-full',
        'border border-sage/80 dark:border-white/10 bg-white dark:bg-[#1A231E]',
        'shadow-xs transition-all select-none',
        className
      )}
      role="group"
      aria-label={t('language.switchTitle', { defaultValue: 'Chuyển đổi ngôn ngữ' })}
    >
      {/* Globe Icon in Sage Circle */}
      <button
        type="button"
        onClick={toggleLanguage}
        className="w-7 h-7 rounded-full bg-sage/60 dark:bg-white/10 flex items-center justify-center text-forest dark:text-leaf shrink-0 hover:scale-105 transition-transform cursor-pointer"
        title={t('language.switchTitle', { defaultValue: 'Chuyển đổi ngôn ngữ' })}
      >
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {/* Segmented Buttons for VI and EN */}
      <div className="flex items-center gap-0.5 pr-1">
        <button
          type="button"
          onClick={() => setLanguage('vi')}
          className={cn(
            'px-2.5 py-1 rounded-full text-xs transition-all font-sans cursor-pointer',
            currentLang === 'vi'
              ? 'bg-forest text-white font-bold shadow-xs'
              : 'text-ink/60 dark:text-cream/60 hover:text-forest dark:hover:text-leaf font-medium'
          )}
          aria-pressed={currentLang === 'vi'}
        >
          VI
        </button>

        <span className="text-sage-dark/60 dark:text-white/20 text-[10px] select-none">/</span>

        <button
          type="button"
          onClick={() => setLanguage('en')}
          className={cn(
            'px-2.5 py-1 rounded-full text-xs transition-all font-sans cursor-pointer',
            currentLang === 'en'
              ? 'bg-forest text-white font-bold shadow-xs'
              : 'text-ink/60 dark:text-cream/60 hover:text-forest dark:hover:text-leaf font-medium'
          )}
          aria-pressed={currentLang === 'en'}
        >
          EN
        </button>
      </div>
    </div>
  )
}
