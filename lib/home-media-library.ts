import { getMediaFormat, getMediaName, MEDIA_BUCKET } from "./home-builder"
import { createSupabaseAuthClient } from "./supabase-auth-client"

export const MEDIA_ACCEPT = ".png,.jpg,.jpeg,.webp,.woff,.woff2,.mp4,.webm"

export function mediaLabel(name: string) {
  return getMediaName(name) ? name.slice(37) : name.split("/").at(-1) || name
}

export async function listHomeMedia() {
  const bucket = createSupabaseAuthClient().storage.from(MEDIA_BUCKET)
  const files: string[] = []
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await bucket.list("", { limit: 100, offset, sortBy: { column: "created_at", order: "desc" } })
    if (error) throw error
    const entries: { name: string }[] = data || []
    files.push(...entries.map(({ name }) => name).filter((name) => getMediaName(name)))
    if (!data || data.length < 100) return files
  }
}

export async function uploadHomeMedia(file: File) {
  const format = getMediaFormat(file.name)
  if (!format) throw new Error("Choisis un fichier PNG, JPEG, WebP, WOFF, WOFF2, MP4 ou WebM.")
  const limit = format[0] === "font" ? 0.6 : format[0] === "image" ? 3 : 6
  if (file.size === 0 || file.size > limit * 1024 * 1024) throw new Error(`Le fichier doit faire entre 1 octet et ${limit} Mo.`)
  const base = file.name.replace(/\.[^.]*$/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "media"
  const name = `${crypto.randomUUID()}-${base}.${file.name.split(".").pop()!.toLowerCase()}`
  const { error } = await createSupabaseAuthClient().storage.from(MEDIA_BUCKET).upload(name, file, { contentType: format[1], upsert: false })
  if (error) throw error
  return name
}

export async function getHomePreviewUrls(names: string[]) {
  const { data, error } = await createSupabaseAuthClient().storage.from(MEDIA_BUCKET).createSignedUrls(names, 3600)
  if (error) throw error
  const signedFiles: { path: string | null; signedUrl: string | null }[] = data || []
  return Object.fromEntries(signedFiles.flatMap(({ path, signedUrl }) => path && signedUrl ? [[path, signedUrl]] : []))
}
