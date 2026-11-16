import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  const { t } = useTranslation('errors')

  return (
    <div className="mx-auto max-w-md text-center py-16 font-inter">
      <p className="font-poppins text-5xl font-black text-[#C5A059]">{t('notFound.code')}</p>
      <h1 className="mt-3 font-poppins text-2xl font-bold text-[#1F1D1A] dark:text-[#F5F2EB]">
        {t('notFound.title')}
      </h1>
      <p className="mt-2 text-sm text-[#524B42] dark:text-[#AAA295]">
        {t('notFound.description')}
      </p>
      <div className="mt-6 font-poppins">
        <Link to="/">
          <Button variant="secondary">{t('notFound.backHome')}</Button>
        </Link>
      </div>
    </div>
  )
}
