import { useRef } from 'react'
import { UploadCloud } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface FileUploadButtonProps {
  file: File | null
  onChange: (file: File | null) => void
}

export function FileUploadButton({ file, onChange }: FileUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="flex items-center gap-2">
      <Input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(event) => {
          const next = event.target.files?.[0] ?? null
          onChange(next)
          event.target.value = ''
        }}
      />
      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
        <UploadCloud className="mr-2 h-4 w-4" />
        {file ? file.name : 'Upload receipt'}
      </Button>
      {file ? <span className="text-sm text-muted-foreground">{file.name}</span> : null}
    </div>
  )
}
