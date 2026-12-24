import * as React from 'react'
import { cn } from '@/utils/cn'

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success'
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variants = {
    default: 'border-transparent bg-[#9F3C16] text-white shadow-xs',
    secondary: 'border-transparent bg-[#BCEECF] text-[#224F39]',
    destructive: 'border-transparent bg-[#BA1A1A] text-white shadow-xs',
    outline: 'border-[#DEC0B7] text-[#171D18] dark:border-[#2C362F] dark:text-[#ECF2EA]',
    success: 'border-transparent bg-[#BCEECF] text-[#224F39]',
  }

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#9F3C16] focus:ring-offset-2',
        variants[variant],
        className
      )}
      {...props}
    />
  )
}
