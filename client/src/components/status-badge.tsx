import { Badge } from '@/components/ui/badge'

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info'

const TONE_VARIANT: Record<Tone, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  success: 'default',
  warning: 'outline',
  danger: 'destructive',
  neutral: 'secondary',
  info: 'secondary',
}

/** Statuses the backend can return, mapped to a badge tone. */
const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: 'success',
  CLOSED: 'success',
  APPROVED: 'success',
  PAID: 'success',
  OPEN: 'warning',
  PENDING: 'warning',
  PARTIAL: 'warning',
  UNPAID: 'warning',
  OVERDUE: 'danger',
  BLOCKED: 'danger',
  LOST: 'danger',
  EXPIRED: 'danger',
  FAILED: 'danger',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
  INACTIVE: 'neutral',
}

interface StatusBadgeProps {
  status: string
  /** Overrides the label, e.g. "Active" for a boolean. */
  label?: string
  className?: string
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const tone = STATUS_TONE[status.toUpperCase()] ?? 'neutral'

  return (
    <Badge variant={TONE_VARIANT[tone]} className={className}>
      {label ?? status}
    </Badge>
  )
}
