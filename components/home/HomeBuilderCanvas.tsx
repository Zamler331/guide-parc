"use client"

import { useEffect, useMemo, useState, useSyncExternalStore, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { Pause, Play } from "lucide-react"
import { HOME_BUTTONS } from "@/lib/appearance-defaults"
import { BLOCK_LABELS, getMediaName, homeBuilderAssetNames, publicMediaUrl, type BuilderBlock, type HomeBuilder } from "@/lib/home-builder"
import { readHomeBuilderMedia } from "@/lib/home-media-cache"
import { shortcutIcons } from "./HomeLayout"
import styles from "./HomeBuilderCanvas.module.css"

function subscribeConnection(callback: () => void) {
  window.addEventListener("online", callback)
  window.addEventListener("offline", callback)
  return () => {
    window.removeEventListener("online", callback)
    window.removeEventListener("offline", callback)
  }
}

function subscribeMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)")
  query.addEventListener("change", callback)
  return () => query.removeEventListener("change", callback)
}

function fontFamily(asset: string) {
  return `HomeMedia-${asset.slice(0, 36)}`
}

function useLocalMedia(names: string, offline: boolean) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!offline || !names) return
    let active = true
    const objectUrls: string[] = []
    Promise.all(names.split(",").map(async (name) => [name, await readHomeBuilderMedia(name)] as const)).then((files) => {
      if (!active) return
      setUrls(Object.fromEntries(files.flatMap(([name, blob]) => {
        if (!blob) return []
        const url = URL.createObjectURL(blob)
        objectUrls.push(url)
        return [[name, url]]
      })))
    })
    return () => {
      active = false
      objectUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [names, offline])
  return offline ? urls : null
}

type CanvasEditor = {
  selectedId: string | null
  urls: Record<string, string>
  onSelect: (id: string | null) => void
  onPointerDown: (event: PointerEvent<HTMLElement>, block: BuilderBlock, mode: "move" | "resize") => void
}

export default function HomeBuilderCanvas({ builder, hours, install, message, editor, onTicketing }: {
  builder: HomeBuilder
  hours: ReactNode
  install: ReactNode
  message?: ReactNode
  editor?: CanvasEditor
  onTicketing?: (event: MouseEvent<HTMLAnchorElement>) => void
}) {
  const online = useSyncExternalStore(subscribeConnection, () => navigator.onLine, () => false)
  const reducedMotion = useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true)
  const [videoPlaying, setVideoPlaying] = useState<boolean | null>(null)
  const [failedVideo, setFailedVideo] = useState("")
  const localNames = homeBuilderAssetNames(builder, false).join(",")
  const offlineUrls = useLocalMedia(localNames, !editor && !online)
  const previewUrls = editor?.urls
  const fontNames = [...new Set([builder.font, ...builder.blocks.filter((item) => item.kind === "text" || item.kind === "link").map(({ font }) => font)].filter(Boolean))].join(",")
  const resolve = useMemo(() => (asset: string) => {
    if (!asset || !getMediaName(asset)) return asset
    return previewUrls ? previewUrls[asset] || "" : offlineUrls?.[asset] || publicMediaUrl(asset)
  }, [offlineUrls, previewUrls])

  useEffect(() => {
    if (!fontNames || !("FontFace" in window)) return
    let active = true
    const faces = fontNames.split(",").flatMap((asset) => {
      const source = resolve(asset)
      if (!source) return []
      const face = new FontFace(fontFamily(asset), `url(${JSON.stringify(source)})`)
      void face.load().then(() => { if (active) document.fonts.add(face) }).catch(() => {})
      return [face]
    })
    return () => {
      active = false
      faces.forEach((face) => document.fonts.delete(face))
    }
  }, [fontNames, resolve])

  const poster = resolve(builder.background.image)
  const video = resolve(builder.background.video)
  const allowVideo = online && video && video !== failedVideo
  const playVideo = allowVideo && (videoPlaying ?? (!reducedMotion && !editor))

  return (
    <div
      className={styles.canvas}
      style={{ background: `linear-gradient(${builder.background.from}, ${builder.background.to})`, fontFamily: builder.font ? `${fontFamily(builder.font)}, var(--font-body), system-ui` : undefined }}
      onClick={editor ? (event) => { if (!(event.target as Element).closest("[data-builder-block], button")) editor.onSelect(null) } : undefined}
    >
      {poster && <img className={styles.backdrop} src={poster} alt="" />}
      {playVideo && <video className={styles.backdrop} src={video} poster={poster || undefined} autoPlay muted loop playsInline preload="none" aria-hidden="true" onError={() => setFailedVideo(video)} />}
      {!!builder.background.overlay && <div className={styles.scrim} style={{ opacity: builder.background.overlay / 100 }} />}

      {builder.blocks.map((block, index) => {
        const selected = editor?.selectedId === block.id
        const image = block.kind === "image" ? resolve(block.image) : ""
        const destination = block.destination === "infos" ? "/infos" : HOME_BUTTONS[block.destination].href
        const isTicketing = block.destination === "billetterie"
        const Icon = block.icon === "none" ? null : shortcutIcons[block.icon]
        const linkContent = <>{Icon && <Icon aria-hidden="true" size={21} />}<span data-builder-fit>{block.text || (block.destination === "infos" ? "Infos" : HOME_BUTTONS[block.destination].label)}</span></>
        const content = block.kind === "image" ? (image ? <img src={image} alt={block.text} draggable={false} style={{ objectFit: block.fit }} /> : null)
          : block.kind === "hours" ? hours
          : block.kind === "install" ? install
          : block.kind === "text" ? <span data-builder-fit className={styles.text}>{block.text}</span>
          : editor ? <div className={styles.link}>{linkContent}</div>
          : <a className={styles.link} href={destination} target={isTicketing ? "_blank" : undefined} rel={isTicketing ? "noopener noreferrer" : undefined} onClick={isTicketing ? onTicketing : undefined}>{linkContent}</a>

        return (
          <div
            key={block.id}
            data-builder-block={block.id}
            className={styles.block}
            data-editing={editor ? "true" : undefined}
            data-selected={selected ? "true" : undefined}
            style={{ left: `${block.x}%`, top: `${block.y}%`, width: `${block.w}%`, height: `${block.h}%`, zIndex: index + 1, color: block.color, backgroundColor: block.fill || undefined, textAlign: block.align, fontSize: `${block.size / 16}rem`, fontWeight: block.weight, fontFamily: block.font ? `${fontFamily(block.font)}, var(--font-body), system-ui` : undefined }}
            onPointerDown={editor ? (event) => editor.onPointerDown(event, block, "move") : undefined}
            onClick={editor ? () => editor.onSelect(block.id) : undefined}
            role={editor ? "button" : undefined}
            tabIndex={editor ? 0 : undefined}
            aria-label={editor ? block.text || BLOCK_LABELS[block.kind] : undefined}
            aria-pressed={editor ? selected : undefined}
            onKeyDown={editor ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); editor.onSelect(block.id) } } : undefined}
          >
            <div className={styles.content} data-builder-content>{content}</div>
            {selected && <span className={styles.handle} aria-hidden="true" onPointerDown={(event) => { event.stopPropagation(); editor?.onPointerDown(event, block, "resize") }} />}
          </div>
        )
      })}

      {allowVideo && (
        <button type="button" className={styles.play} title={playVideo ? "Mettre le fond en pause" : "Lire le fond vidéo"} aria-label={playVideo ? "Mettre le fond en pause" : "Lire le fond vidéo"} onClick={() => setVideoPlaying(!playVideo)}>
          {playVideo ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
        </button>
      )}
      {message && <div className={styles.notice}>{message}</div>}
    </div>
  )
}
