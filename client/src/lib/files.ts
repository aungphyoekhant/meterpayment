/**
 * Public URL of a stored file. The backend stores uploads in SeaweedFS and
 * returns the object key; there is no endpoint that signs or serves them, so
 * the URL is built from the storage base.
 *
 * shortcut: the bucket must allow public reads. Move to presigned URLs once
 * the backend exposes a signing endpoint.
 */
const FILES_BASE =
  import.meta.env.VITE_FILES_BASE_URL ?? 'http://localhost:8333/cannopy-files'

export function fileUrl(key?: string | null): string | undefined {
  if (!key) return undefined
  return `${FILES_BASE}/${key}`
}
