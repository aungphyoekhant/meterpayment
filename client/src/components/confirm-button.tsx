import type { ReactNode } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import type { VariantProps } from 'class-variance-authority'

interface ConfirmButtonProps extends VariantProps<typeof buttonVariants> {
  children: ReactNode
  title: string
  description: string
  onConfirm: () => void
  pending?: boolean
}

export function ConfirmButton({ children, title, description, onConfirm, pending, variant = 'destructive', size = 'sm' }: ConfirmButtonProps) {
  return (
    <Dialog>
      <DialogTrigger asChild><Button size={size} variant={variant} disabled={pending}>{children}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <DialogClose asChild><Button variant="destructive" onClick={onConfirm}>{pending ? 'Working…' : 'Confirm'}</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
