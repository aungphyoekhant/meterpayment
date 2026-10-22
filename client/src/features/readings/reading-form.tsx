import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'

import { readingsService } from '@/services/readings.service'
import { metersService } from '@/services/meters.service'
import { ApiError } from '@/services/api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const readingSchema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  reading: z.number().positive('Enter the reading value'),
  readingDate: z.string().min(1, 'Reading date is required'),
})

export type ReadingFormValues = z.infer<typeof readingSchema>

export function CreateReadingDialog() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const { data: metersData } = useQuery({
    queryKey: ['meters', 'all', { search: '' }],
    queryFn: () => metersService.list({ limit: 100 }),
  })
  const meters = metersData?.data.data ?? []

  const form = useForm<ReadingFormValues>({
    resolver: zodResolver(readingSchema),
    defaultValues: { meterId: 0, reading: 0, readingDate: '' },
  })

  const create = useMutation({
    mutationFn: (input: { meterId: number; reading: number; readingDate: string }) =>
      readingsService.create(input),
    onSuccess: () => {
      setServerError(null)
      setOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['readings'] })
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
      toast.success('Reading created')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = form

  const onSubmit = handleSubmit((values) =>
    create.mutate({
      meterId: values.meterId,
      reading: values.reading,
      readingDate: values.readingDate,
    }),
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create reading
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create reading</DialogTitle>
          <DialogDescription>Record a new meter reading.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label>Meter</Label>
            <Select
              value={String(watch('meterId'))}
              onValueChange={(value) => setValue('meterId', Number(value), { shouldValidate: true })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a meter" />
              </SelectTrigger>
              <SelectContent>
                {meters.map((meter) => (
                  <SelectItem key={meter.id} value={String(meter.id)}>
                    {meter.meterNumber} — {meter.memberName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.meterId ? <p className="text-sm text-destructive">{errors.meterId.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="reading-value">Reading value</Label>
            <Input id="reading-value" type="number" step="any" {...register('reading', { valueAsNumber: true })} />
            {errors.reading ? <p className="text-sm text-destructive">{errors.reading.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="reading-date">Reading date</Label>
            <Input id="reading-date" type="date" {...register('readingDate')} />
            {errors.readingDate ? <p className="text-sm text-destructive">{errors.readingDate.message}</p> : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || create.isPending}>
              {create.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
