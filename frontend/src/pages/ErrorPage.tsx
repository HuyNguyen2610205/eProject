import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ErrorState } from '@/components/common/ErrorState'
import { Button } from '@/components/ui/button'

export function ErrorPage() {
  const { t } = useTranslation('errors')

  return (
    <div className="py-12">
      <ErrorState
        title={t('general.title')}
        message={t('general.message')}
        onRetry={() => window.location.reload()}
        action={
          <Button asChild size="sm">
            <Link to="/">{t('general.backHome')}</Link>
          </Button>
        }
      />
    </div>
  )
}
