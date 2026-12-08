import type { FormEvent, ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

interface FormPageShellProps {
  title: string
  description: string
  error?: string | null
  submitLabel: string
  pending: boolean
  onCancel: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  children: ReactNode
}

export function FormPageShell({
  title,
  description,
  error,
  submitLabel,
  pending,
  onCancel,
  onSubmit,
  children,
}: FormPageShellProps) {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Card className="rounded-2xl">
        <CardHeader className="border-b bg-muted/20 px-4 py-5 sm:px-6">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-5 sm:px-6 sm:pb-6">
          <form className="space-y-5" onSubmit={onSubmit}>
            {error ? (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {children}
            <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
              <Button className="w-full sm:w-auto" type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
              <Button className="w-full sm:w-auto" type="submit" disabled={pending}>
                {pending ? 'Saving…' : submitLabel}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
