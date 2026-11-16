import { useTranslation } from 'react-i18next'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/utils/cn'

export interface LoadingStateProps {
  message?: string
  fullScreen?: boolean
  className?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

export function LoadingState({
  message,
  fullScreen = false,
  className,
  size = 'md',
}: LoadingStateProps) {
  const { t } = useTranslation('errors')
  const displayMessage = message ?? t('general.loadingDefault')

  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center p-6 text-center',
        fullScreen ? 'min-h-[70vh]' : 'min-h-[160px]',
        className
      )}
    >
      <Spinner size={size} className="mb-3" />
      {displayMessage && (
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 animate-pulse">
          {displayMessage}
        </p>
      )}
    </div>
  )
}
