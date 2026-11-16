import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { CheckCircle2 } from 'lucide-react'
import { ROUTES } from '@/routes/route-paths'

export function VerifyEmailPage() {
  const { t } = useTranslation('auth')

  return (
    <Card className="w-full rounded-3xl border border-[#E3EEE7] dark:border-[#2C3830] bg-white dark:bg-[#1A221C] shadow-xl p-4 sm:p-6 font-sans">
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-2">
          <span className="w-10 h-10 rounded-full bg-[#E3EEE7] dark:bg-[#202A24] text-[#2D7B56] dark:text-[#4A9B6F] grid place-items-center">
            <CheckCircle2 className="w-5 h-5 text-[#2D7B56] dark:text-[#4A9B6F]" />
          </span>
        </div>
        <CardTitle className="font-serif text-2xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
          {t('verifyEmail.title')}
        </CardTitle>
        <CardDescription className="text-sm text-[#18352A]/65 dark:text-[#A1B0A4] mt-1">
          {t('verifyEmail.verifying')}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <Alert variant="default" className="rounded-2xl border-[#E3EEE7] dark:border-[#2C3830] bg-[#F0F6F2] dark:bg-[#151D16]">
          <AlertTitle className="font-bold text-[#2D7B56] dark:text-[#4A9B6F]">{t('verifyEmail.successTitle')}</AlertTitle>
          <AlertDescription className="text-xs text-[#18352A]/80 dark:text-[#ECF2EA]/80 mt-1">
            {t('verifyEmail.successDesc')}
          </AlertDescription>
        </Alert>
      </CardContent>

      <CardFooter className="pt-2">
        <Button asChild className="w-full py-3.5 bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-sm rounded-xl shadow-lg shadow-[#2D7B56]/20 transition-all cursor-pointer">
          <Link to={ROUTES.LOGIN}>{t('verifyEmail.goToLogin')}</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
