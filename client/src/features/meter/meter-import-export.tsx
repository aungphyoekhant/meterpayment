import { useRef } from 'react'
import { Download, Upload } from 'lucide-react'
import { toast } from 'sonner'

import { metersService } from '@/services/meters.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'

export function MeterImportExport() {
  const inputRef = useRef<HTMLInputElement>(null)

  const importMeters = useApiMutation({
    mutationFn: (file: File) => metersService.importMeters(file),
    successMessage: 'Meters imported',
    invalidate: [['meters']],
    onSuccess: (response) => {
      const inserted = response?.data?.insertedCount ?? 0
      toast.success(`Imported ${inserted} meter(s)`)
    },
  })

  const exportMeters = useApiMutation({
    mutationFn: () => metersService.export(),
    successMessage: 'Meter sheet downloaded',
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'meters.xlsx'
      link.click()
      URL.revokeObjectURL(url)
    },
  })

  return (
    <div className="flex items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) importMeters.mutate(file)
          event.target.value = ''
        }}
      />
      <Button
        variant="outline"
        disabled={importMeters.isPending}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="mr-2 h-4 w-4" />
        {importMeters.isPending ? 'Importing…' : 'Import'}
      </Button>
      <Button
        variant="outline"
        disabled={exportMeters.isPending}
        onClick={() => exportMeters.mutate()}
      >
        <Download className="mr-2 h-4 w-4" />
        {exportMeters.isPending ? 'Exporting…' : 'Export'}
      </Button>
    </div>
  )
}
