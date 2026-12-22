import { cn } from 'cn'
import type { ComponentProps } from 'react'

export function PageContainer({
  className,
  ...props
}: ComponentProps<'main'>) {
  return (
    <main
      className={cn(
        'mx-auto min-h-dvh w-full max-w-md pt-16 pb-10 md:pb-8',
        className,
      )}
      {...props}
    />
  )
}
