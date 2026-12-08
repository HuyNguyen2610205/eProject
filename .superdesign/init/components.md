# Shared UI Components

This document contains the complete source code for core reusable UI primitives in the project.

---

## Button
- **Path**: `frontend/src/components/ui/button.tsx`
- **Description**: Primary polymorphic button supporting variants, sizes, loading state with spinner, and asChild composition.
- **Props**: `variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'`, `size?: 'default' | 'sm' | 'lg' | 'icon'`, `isLoading?: boolean`, `asChild?: boolean`

```tsx
import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import {
  buttonVariants,
  type ButtonVariant,
  type ButtonSize,
} from './button-variants'

export type { ButtonVariant, ButtonSize }

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'default',
      isLoading = false,
      asChild = false,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const classes = buttonVariants({ variant, size, className })

    if (asChild && React.isValidElement(children)) {
      const childProps = children.props as { className?: string }
      return React.cloneElement(
        children as React.ReactElement<{ className?: string }>,
        {
          className: cn(classes, childProps.className),
          ...props,
        }
      )
    }

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={classes}
        {...props}
      >
        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
```

---

## Button Variants
- **Path**: `frontend/src/components/ui/button-variants.ts`
- **Description**: Style definitions and size helpers for buttons.

```ts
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
```

---

## Badge
- **Path**: `frontend/src/components/ui/badge.tsx`
- **Description**: Rounded indicator tag for statuses, categories, and counters.
- **Props**: `variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success'`

```tsx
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
```

---

## Input
- **Path**: `frontend/src/components/ui/input.tsx`
- **Description**: Base text input control with light and dark mode styles.
- **Props**: Standard HTML input attributes.

```tsx
import * as React from 'react'
import { cn } from '@/utils/cn'

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-9 w-full rounded-md border border-zinc-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:placeholder:text-zinc-500',
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)

Input.displayName = 'Input'
```

---

## Card (Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter)
- **Path**: `frontend/src/components/ui/card.tsx`
- **Description**: Container card with sub-components for header, title, description, content, and footer.

```tsx
import * as React from 'react'
import { cn } from '@/utils/cn'

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('rounded-2xl border border-[#DEC0B7] bg-white text-[#171D18] shadow-xs dark:border-[#2C362F] dark:bg-[#1A221C] dark:text-[#ECF2EA]', className)}
      {...props}
    />
  )
)
Card.displayName = 'Card'

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
  )
)
CardHeader.displayName = 'CardHeader'

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn('font-serif font-bold leading-none tracking-tight text-lg text-[#171D18] dark:text-[#ECF2EA]', className)}
      {...props}
    />
  )
)
CardTitle.displayName = 'CardTitle'

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn('text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed', className)} {...props} />
  )
)
CardDescription.displayName = 'CardDescription'

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
  )
)
CardContent.displayName = 'CardContent'

export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center p-6 pt-0', className)} {...props} />
  )
)
CardFooter.displayName = 'CardFooter'
```

---

## FormField
- **Path**: `frontend/src/components/ui/form-field.tsx`
- **Description**: Form field wrapper with label, error message, helper text, and accessibility aria attributes.

```tsx
import * as React from 'react'
import { Label } from './label'
import { cn } from '@/utils/cn'

export interface FormFieldProps {
  id?: string
  label?: string
  error?: string
  helperText?: string
  required?: boolean
  className?: string
  children: React.ReactNode
}

export function FormField({
  id,
  label,
  error,
  helperText,
  required = false,
  className,
  children,
}: FormFieldProps) {
  const errorId = id && error ? `${id}-error` : undefined
  const helperId = id && helperText ? `${id}-helper` : undefined
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between">
          <Label htmlFor={id} className="text-sm font-medium">
            {label}
            {required && <span className="text-red-500 ml-1">*</span>}
          </Label>
        </div>
      )}

      <div
        className="relative"
        data-invalid={!!error}
        aria-describedby={describedBy}
      >
        {children}
      </div>

      {helperText && !error && (
        <p id={helperId} className="text-xs text-zinc-500 dark:text-zinc-400">
          {helperText}
        </p>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
          {error}
        </p>
      )}
    </div>
  )
}
```

---

## EmptyState & ErrorState
- **Path**: `frontend/src/components/common/EmptyState.tsx`, `frontend/src/components/common/ErrorState.tsx`
- **Description**: Standardized feedback states for missing data and network/server errors.

```tsx
// EmptyState.tsx
import * as React from 'react'
import { FolderOpen } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface EmptyStateProps {
  icon?: React.ElementType
  title?: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon = FolderOpen,
  title = 'No items found',
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center bg-zinc-50/50 dark:bg-zinc-900/50',
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400 mb-3">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
```
