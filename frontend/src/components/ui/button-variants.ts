import { cn } from '@/utils/cn'

export type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'
export type ButtonSize = 'default' | 'sm' | 'lg' | 'icon'

export interface ButtonVariantsOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
}

export function buttonVariants({
  variant = 'default',
  size = 'default',
  className,
}: ButtonVariantsOptions = {}): string {
  const baseStyles =
    'inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9F3C16] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer'

  const variants = {
    default: 'bg-[#9F3C16] text-white shadow-xs hover:bg-[#BF542C] active:scale-[0.98]',
    destructive: 'bg-[#BA1A1A] text-white shadow-xs hover:bg-[#93000A]',
    outline: 'border border-[#DEC0B7] bg-transparent text-[#171D18] hover:bg-[#EFF5ED] dark:border-[#2C362F] dark:text-[#ECF2EA] dark:hover:bg-[#202821]',
    secondary: 'bg-[#EFF5ED] text-[#171D18] hover:bg-[#E4EAE2] dark:bg-[#202821] dark:text-[#ECF2EA] dark:hover:bg-[#283229]',
    ghost: 'hover:bg-[#EFF5ED] text-[#171D18] hover:text-[#9F3C16] dark:hover:bg-[#202821] dark:text-[#ECF2EA]',
    link: 'text-[#9F3C16] underline-offset-4 hover:underline dark:text-[#FFB59C]',
  }

  const sizes = {
    default: 'h-10 px-4 py-2',
    sm: 'h-8 rounded-lg px-3 text-xs',
    lg: 'h-12 rounded-xl px-8 text-base font-semibold',
    icon: 'h-9 w-9 rounded-xl',
  }

  return cn(baseStyles, variants[variant], sizes[size], className)
}
