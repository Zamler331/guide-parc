import { getMediaFormat, getMediaName, homeBuilderAssetNames, MEDIA_BUCKET, normalizeHomeBuilder } from "@/lib/home-builder"
import { supabase } from "@/lib/supabase"

const noStore = { "Cache-Control": "no-store" }

export async function GET(request: Request, { params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params
  const format = getMediaFormat(asset)
  if (!getMediaName(asset) || !format) return new Response(null, { status: 404, headers: noStore })

  try {
    const published = await supabase.from("app_visual_profiles")
      .select("settings").eq("status", "published").maybeSingle()
    if (published.error) return new Response(null, { status: 502, headers: noStore })
    const builder = normalizeHomeBuilder(published.data?.settings?.home?.builder)
    if (!homeBuilderAssetNames(builder).includes(asset)) {
      return new Response(null, { status: 404, headers: noStore })
    }

    const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(asset, 120)
    if (!data?.signedUrl) return new Response(null, { status: 404, headers: noStore })

    const range = request.headers.get("range")
    const upstream = await fetch(data.signedUrl, {
      cache: "no-store",
      signal: request.signal,
      headers: format[0] === "video" && range && /^bytes=\d{0,12}-\d{0,12}$/.test(range) ? { Range: range } : undefined,
    })
    if (!upstream.ok) return new Response(null, { status: upstream.status === 416 ? 416 : 502, headers: noStore })

    const headers = new Headers({
      "Content-Type": format[1],
      "Cache-Control": format[0] === "video" ? "private, no-store" : "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    })
    for (const key of ["accept-ranges", "content-range", "content-length"]) {
      const value = upstream.headers.get(key)
      if (value && (key !== "content-length" || !upstream.headers.has("content-encoding"))) headers.set(key, value)
    }
    return new Response(upstream.body, { status: upstream.status, headers })
  } catch {
    return new Response(null, { status: 502, headers: noStore })
  }
}
