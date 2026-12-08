import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/(app)/_layout/nfc')({
  component: () => <Outlet />,
  head: () => ({ meta: [{ title: 'NFC cards · Meter Payment' }] }),
})
