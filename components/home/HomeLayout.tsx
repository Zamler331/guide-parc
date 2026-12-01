import type { ReactNode } from "react"
import {
  CalendarDays, Clock, Compass, FerrisWheel, IceCreamCone, Info, Leaf,
  MapPinned, Snowflake, Sparkles, Star, Theater, Ticket, Utensils,
} from "lucide-react"
import {
  HOME_BUTTONS,
  type AppearanceSettings,
  type FontChoice,
  type HomeButtonKey,
  type HomeElementAppearance,
} from "@/lib/appearance-defaults"
import styles from "./HomeLayout.module.css"

type HomeAppearance = AppearanceSettings["home"]
type HomeBlock = keyof HomeAppearance["layout"]

export const shortcutIcons = {
  map: MapPinned,
  calendar: CalendarDays,
  show: Theater,
  ticket: Ticket,
  star: Star,
  food: Utensils,
  compass: Compass,
  ferris: FerrisWheel,
  clock: Clock,
  iceCream: IceCreamCone,
  info: Info,
}

const decorationIcons = { snow: Snowflake, leaves: Leaf, sparkles: Sparkles }
const decorationPositions = [
  [11, 14, 16, -16], [86, 19, 21, 18], [17, 39, 24, -23],
  [92, 47, 13, 31], [9, 65, 18, 19], [82, 68, 25, -17],
] as const

function getFontFamily(choice: FontChoice) {
  switch (choice) {
    case "rounded": return "var(--font-heading), ui-rounded, system-ui, sans-serif"
    case "serif": return "Georgia, Cambria, 'Times New Roman', serif"
    case "mono": return "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    default: return "var(--font-body), system-ui, sans-serif"
  }
}

export function homeElementStyle(element: HomeElementAppearance) {
  if (element.offsetX === 0 && element.offsetY === 0 && element.scale === 1) return undefined

  return {
    transform: `translate(${element.offsetX}px, ${element.offsetY}px) scale(${element.scale})`,
  }
}

export function HomeShortcutFace({ home, shortcut }: { home: HomeAppearance; shortcut: HomeButtonKey }) {
  const button = home.buttons[shortcut]
  const Icon = shortcutIcons[button.icon]

  return (
    <span
      className={styles.tile}
      style={{ backgroundColor: button.backgroundColor, color: button.textColor, boxShadow: `0 3px 0 ${button.shadowColor}, 0 6px 12px ${button.shadowColor}` }}
    >
      <Icon aria-hidden="true" className={styles.tileIcon} style={{ color: button.iconColor }} strokeWidth={2.3} />
      <span className={styles.tileLabel}>{button.label?.trim() || HOME_BUTTONS[shortcut].label}</span>
    </span>
  )
}

export default function HomeLayout({
  home, status, install, message, renderShortcut, renderBlock,
}: {
  home: HomeAppearance
  status: ReactNode
  install: ReactNode
  message?: ReactNode
  renderShortcut: (key: HomeButtonKey) => ReactNode
  renderBlock?: (key: HomeBlock, className: string, content: ReactNode) => ReactNode
}) {
  function block(key: HomeBlock, className: string, content: ReactNode) {
    if (!home.layout[key].visible) return null
    if (renderBlock) return renderBlock(key, className, content)

    return <div className={className} style={homeElementStyle(home.layout[key])}>{content}</div>
  }

  const Decoration = home.decoration === "none" ? null : decorationIcons[home.decoration]

  return (
    <div className={styles.viewport}>
      <div
        className={styles.layout}
        data-decoration={home.decoration}
        style={{
          background: `linear-gradient(to bottom, ${home.backgroundFrom}, ${home.backgroundVia}, ${home.backgroundTo})`,
          fontFamily: getFontFamily(home.typography.bodyFont),
        }}
      >
        {home.backgroundImageUrl && <img alt="" src={home.backgroundImageUrl} className={styles.backdrop} />}
        {Decoration && (
          <div className={styles.decorations} aria-hidden="true">
            {decorationPositions.map(([x, y, size, rotation]) => (
              <Decoration key={x} size={size} style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${rotation}deg)` }} />
            ))}
          </div>
        )}

        {block("logo", styles.brand, (
          <>
            <span className={styles.logoGlow} style={{ backgroundColor: home.logoGlowColor }} />
            <img src={home.logoImageUrl} alt="La Récré des 3 Curés" className={home.logoImageUrl === "/logo-recre.png" ? styles.legacyLogo : styles.logo} />
          </>
        ))}

        {block("heading", styles.heading, (
          <>
            <p className={styles.eyebrow} style={{ color: home.eyebrowColor }}>{home.eyebrowText}</p>
            <h1 className={styles.title} style={{ color: home.titleColor, fontFamily: getFontFamily(home.typography.headingFont) }}>{home.title}</h1>
            <p className={styles.subtitle} style={{ color: home.subtitleColor }}>{home.subtitle}</p>
          </>
        ))}

        <div className={styles.status}>{status}</div>
        {block("installButton", styles.install, install)}

        <div className={styles.artwork}>
          {block("mascot", styles.mascot, (
            <img src={home.mascotImageUrl} alt="Mascotte du parc" className={home.mascotImageUrl === "/home-mascotte.png" ? styles.legacyMascot : undefined} />
          ))}
        </div>

        {block("buttons", styles.shortcuts, home.buttonOrder.map(renderShortcut))}
        {message && <div className={styles.notice}>{message}</div>}
      </div>
    </div>
  )
}
