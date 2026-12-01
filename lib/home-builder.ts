import type { AppearanceSettings, HomeButtonIcon, HomeButtonKey } from "./appearance-defaults"

export const MEDIA_BUCKET = "appearance-media"
export const MEDIA_FORMATS = {
  png: ["image", "image/png"], jpg: ["image", "image/jpeg"], jpeg: ["image", "image/jpeg"], webp: ["image", "image/webp"],
  woff2: ["font", "font/woff2"], woff: ["font", "font/woff"],
  mp4: ["video", "video/mp4"], webm: ["video", "video/webm"],
} as const
type MediaExtension = keyof typeof MEDIA_FORMATS
export type MediaKind = (typeof MEDIA_FORMATS)[MediaExtension][0]
export const BLOCK_LABELS = { text: "Texte", image: "Image ou logo", link: "Raccourci", hours: "Horaires du jour", install: "Installation" } as const
export type BlockKind = keyof typeof BLOCK_LABELS
export type HomeRect = { x: number; y: number; w: number; h: number }
export type BuilderBlock = HomeRect & {
  id: string; kind: BlockKind; text: string; color: string; fill: string;
  size: number; weight: number; align: "left" | "center" | "right";
  font: string; image: string; fit: "contain" | "cover";
  destination: HomeButtonKey | "infos"; icon: HomeButtonIcon | "none";
}
export type HomeBuilder = {
  version: 1;
  background: { from: string; to: string; image: string; video: string; overlay: number };
  font: string;
  blocks: BuilderBlock[];
}

export const MAX_HOME_BLOCKS = 36
export const DEFAULT_HOME_BUILDER: HomeBuilder = {
  version: 1,
  background: { from: "#123363", to: "#188679", image: "", video: "", overlay: 0 },
  font: "",
  blocks: [],
}

export function getMediaFormat(value: string) {
  const suffix = value.split(".").pop()?.toLowerCase() || ""
  return Object.hasOwn(MEDIA_FORMATS, suffix) ? MEDIA_FORMATS[suffix as MediaExtension] : null
}

export function getMediaName(value: string) {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}-[a-z0-9][a-z0-9-]{0,62}\.[a-z0-9]+$/.test(value) && getMediaFormat(value) ? value : null
}

export function publicMediaUrl(name: string) {
  return `/api/appearance-media/${name}`
}

function safeExistingImage(value: unknown) {
  return typeof value === "string" && (/^\/(?![\/\\])/.test(value) || /^https:\/\//.test(value)) ? value : ""
}

function media(value: unknown, kind: MediaKind) {
  return typeof value === "string" && getMediaName(value) && getMediaFormat(value)?.[0] === kind ? value : ""
}

function image(value: unknown) {
  return media(value, "image") || safeExistingImage(value)
}

function text(value: unknown, fallback = "", length = 240) {
  return typeof value === "string" ? value.slice(0, length) : fallback
}

function color(value: unknown, fallback: string) {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value : fallback
}

function number(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.max(min, Math.min(max, value)) * 10) / 10
    : fallback
}

export function fitHomeRect(rect: HomeRect): HomeRect {
  const w = number(rect.w, 8, 100, 40)
  const h = number(rect.h, 4, 100, 12)
  return { x: number(rect.x, 0, 100 - w, 0), y: number(rect.y, 0, 100 - h, 0), w, h }
}

export function newHomeBlock(kind: BlockKind, id: string): BuilderBlock {
  const sizes = { text: [70, 10], image: [42, 26], link: [38, 13], hours: [75, 12], install: [85, 16] }
  const [w, h] = sizes[kind]
  return {
    id, kind, x: (100 - w) / 2, y: (100 - h) / 2, w, h,
    text: kind === "text" ? "Nouveau texte" : kind === "link" ? "Plan du parc" : "",
    color: kind === "link" ? "#1c2631" : "#ffffff", fill: kind === "link" ? "#fff2d7" : "",
    size: kind === "text" ? 22 : 14, weight: 700, align: "center", font: "", image: "", fit: "contain",
    destination: "map", icon: kind === "link" ? "map" : "none",
  }
}

export function normalizeHomeBuilder(value?: HomeBuilder | null): HomeBuilder | null {
  if (!value || value.version !== 1 || !Array.isArray(value.blocks)) return null
  const background = value.background
  const ids = new Set<string>()
  const blocks: BuilderBlock[] = []
  for (const item of value.blocks.slice(0, MAX_HOME_BLOCKS)) {
    if (!item || !Object.hasOwn(BLOCK_LABELS, item.kind) || typeof item.id !== "string" || !item.id || ids.has(item.id)) continue
    ids.add(item.id)
    const defaults = newHomeBlock(item.kind, item.id)
    blocks.push({
      ...defaults, ...fitHomeRect(item),
      text: text(item.text, defaults.text),
      color: color(item.color, defaults.color), fill: item.fill ? color(item.fill, defaults.fill) : "",
      size: number(item.size, 10, 52, defaults.size), weight: number(item.weight, 400, 900, defaults.weight),
      align: item.align === "left" || item.align === "right" ? item.align : "center",
      font: media(item.font, "font"), image: image(item.image), fit: item.fit === "cover" ? "cover" : "contain",
      destination: ["map", "horaires", "programme", "billetterie", "attractions", "restauration", "infos"].includes(item.destination) ? item.destination : "map",
      icon: ["none", "map", "calendar", "show", "ticket", "star", "food", "compass", "ferris", "clock", "iceCream", "info"].includes(item.icon) ? item.icon : "none",
    })
  }
  return {
    version: 1,
    background: {
      from: color(background?.from, DEFAULT_HOME_BUILDER.background.from),
      to: color(background?.to, DEFAULT_HOME_BUILDER.background.to),
      image: image(background?.image), video: media(background?.video, "video"),
      overlay: number(background?.overlay, 0, 85, 0),
    },
    font: media(value.font, "font"), blocks,
  }
}

export function homeBuilderAssetNames(builder: HomeBuilder | null, includeVideo = true) {
  if (!builder) return []
  return Array.from(new Set([
    builder.background.image, includeVideo ? builder.background.video : "", builder.font,
    ...builder.blocks.flatMap((block) => block.kind === "image" ? [block.image] : [block.font]),
  ].filter((value) => getMediaName(value))))
}

export function createHomeTemplate(home: AppearanceSettings["home"]): HomeBuilder {
  const blocks: BuilderBlock[] = []
  function add(kind: BlockKind, id: string, values: Partial<BuilderBlock>) {
    blocks.push({ ...newHomeBlock(kind, id), ...values })
  }

  if (home.layout.logo.visible) add("image", "logo", { text: "Logo du parc", image: home.logoImageUrl, x: 23, y: 1, w: 54, h: 15 })
  if (home.layout.mascot.visible) add("image", "mascot", { text: "Mascotte du parc", image: home.mascotImageUrl, x: 15, y: 37, w: 70, h: 39 })
  if (home.layout.heading.visible) {
    add("text", "eyebrow", { text: home.eyebrowText, y: 16, h: 4, size: 12, color: home.eyebrowColor })
    add("text", "title", { text: home.title, x: 3, w: 94, y: 20, h: 8, size: 21, weight: 800, color: home.titleColor })
    add("text", "subtitle", { text: home.subtitle, x: 3, w: 94, y: 28, h: 5, size: 13, color: home.subtitleColor })
  }
  add("hours", "hours", { y: 33, h: 7 })
  if (home.layout.installButton.visible) add("install", "install", { y: 40, h: 15 })
  if (home.layout.buttons.visible) home.buttonOrder.forEach((destination, index) => {
    const style = home.buttons[destination]
    add("link", `link-${destination}`, { destination, text: style.label, fill: style.backgroundColor, color: style.textColor, icon: style.icon, x: 2 + (index % 3) * 32.5, y: 76 + Math.floor(index / 3) * 11.5, w: 31, h: 10.5, size: 12 })
  })
  return normalizeHomeBuilder({
    ...DEFAULT_HOME_BUILDER,
    background: { ...DEFAULT_HOME_BUILDER.background, from: home.backgroundFrom, to: home.backgroundTo, image: home.backgroundImageUrl },
    blocks,
  })!
}
