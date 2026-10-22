import type { ReactNode } from 'react'

export interface DetailField {
  label: string
  value: ReactNode
}

export function RecordDetails({ fields }: { fields: DetailField[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <div key={field.label} className="space-y-1">
          <p className="text-xs text-muted-foreground">{field.label}</p>
          <p className="text-sm font-medium">{field.value}</p>
        </div>
      ))}
    </div>
  )
}
