import { homeBuilderAssetNames, publicMediaUrl, type HomeBuilder } from "./home-builder"

const MEDIA_CACHE = "home-appearance-v1"

export async function saveHomeBuilderMedia(builder: HomeBuilder | null) {
  const paths = homeBuilderAssetNames(builder, false).map(publicMediaUrl)
  if (!paths.length) return true
  if (!("caches" in window)) return false

  try {
    const cache = await caches.open(MEDIA_CACHE)
    const results = await Promise.allSettled(paths.map(async (path) => {
      if (await cache.match(path)) return
      const response = await fetch(path, { signal: AbortSignal.timeout(12000) })
      if (!response.ok || response.status === 206) throw new Error("Media unavailable")
      if (!/^(image|font)\//.test(response.headers.get("Content-Type") || "")) throw new Error("Invalid media")
      await cache.put(path, response)
    }))
    return results.every((result) => result.status === "fulfilled")
  } catch {
    return false
  }
}

export async function readHomeBuilderMedia(name: string) {
  if (!("caches" in window)) return null
  try {
    const cache = await caches.open(MEDIA_CACHE)
    const response = await cache.match(publicMediaUrl(name))
    return response ? await response.blob() : null
  } catch {
    return null
  }
}
