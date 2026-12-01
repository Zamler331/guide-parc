import type { HomeBuilder } from "./home-builder"

export const APPEARANCE_CACHE_KEY = "appearance_settings"

export const MAP_POINT_TYPES = [
  { value: "attraction", label: "Attractions", shortLabel: "Attr." },
  { value: "restaurant", label: "Restauration", shortLabel: "Food" },
  { value: "shop", label: "Boutiques", shortLabel: "Shop" },
  { value: "toilet", label: "Toilettes", shortLabel: "WC" },
  { value: "first_aid", label: "Secours", shortLabel: "SOS" },
  { value: "parking", label: "Parking", shortLabel: "P" },
  { value: "show", label: "Spectacles", shortLabel: "Show" },
] as const

export const RESTAURANT_MAP_HASH = "#restaurants"
export const TICKETING_URL = "https://www.larecredes3cures.com/billets-et-reservations/"

export const HOME_BUTTONS = {
  map: { label: "Plan du parc", href: "/carte", icon: "map" },
  horaires: { label: "Horaires", href: "/horaires", icon: "calendar" },
  programme: { label: "Programme", href: "/programme", icon: "show" },
  billetterie: { label: "Billetterie", href: TICKETING_URL, icon: "ticket" },
  attractions: { label: "Nos attractions", href: "/attractions", icon: "star" },
  restauration: { label: "Restauration", href: `/carte${RESTAURANT_MAP_HASH}`, icon: "food" },
} as const

export const HOME_BUTTON_ICONS = {
  map: "Plan",
  calendar: "Calendrier",
  show: "Spectacle",
  ticket: "Billet",
  star: "Étoile",
  food: "Couverts",
  compass: "Boussole",
  ferris: "Grande roue",
  clock: "Horloge",
  iceCream: "Glace",
  info: "Information",
} as const

export type MapPointType = (typeof MAP_POINT_TYPES)[number]["value"]
export type HomeButtonKey = keyof typeof HOME_BUTTONS
export type HomeButtonIcon = keyof typeof HOME_BUTTON_ICONS
export type HomeDecoration = "none" | "snow" | "leaves" | "sparkles"

export const HOME_BUTTON_ORDER = Object.keys(HOME_BUTTONS) as HomeButtonKey[]

export type HomeButtonAppearance = {
  label: string
  backgroundColor: string
  shadowColor: string
  textColor: string
  icon: HomeButtonIcon
  iconColor: string
}

export type FontChoice = "system" | "rounded" | "serif" | "mono"

export type HomeElementAppearance = {
  visible: boolean
  offsetX: number
  offsetY: number
  scale: number
}

export type VisualProfileStatus = "draft" | "published" | "archived"

export type VisualProfile = {
  id: string
  name: string
  status: VisualProfileStatus
  settings: AppearanceSettings
  createdAt?: string | null
  updatedAt?: string | null
  publishedAt?: string | null
}

export type AppearanceSettings = {
  home: {
    eyebrowText: string
    title: string
    subtitle: string
    backgroundFrom: string
    backgroundVia: string
    backgroundTo: string
    backgroundImageUrl: string
    decoration: HomeDecoration
    eyebrowColor: string
    titleColor: string
    subtitleColor: string
    mascotImageUrl: string
    logoImageUrl: string
    logoGlowColor: string
    typography: {
      bodyFont: FontChoice
      headingFont: FontChoice
    }
    layout: {
      heading: HomeElementAppearance
      installButton: HomeElementAppearance
      mascot: HomeElementAppearance
      buttons: HomeElementAppearance
      logo: HomeElementAppearance
    }
    buttons: Record<HomeButtonKey, HomeButtonAppearance>
    buttonOrder: HomeButtonKey[]
    builder?: HomeBuilder | null
  }
  map: {
    attractionIconUrl: string
    pointIcons: Record<MapPointType, string>
    pointColors: Record<MapPointType, string>
  }
}

type AppearanceOverrides = Omit<Partial<AppearanceSettings>, "home"> & {
  home?: Omit<Partial<AppearanceSettings["home"]>, "buttons"> & {
    buttons?: Partial<Record<HomeButtonKey, Partial<HomeButtonAppearance>>>
  }
}

const DEFAULT_BUTTON_STYLE = {
  backgroundColor: "#fff2d7",
  shadowColor: "rgba(7,24,53,0.34)",
  textColor: "#1c2631",
  iconColor: "#a72923",
}

function buttonRecord<T>(getValue: (key: HomeButtonKey) => T) {
  return Object.fromEntries(HOME_BUTTON_ORDER.map((key) => [key, getValue(key)])) as Record<HomeButtonKey, T>
}

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  home: {
    eyebrowText: "Guide du parc",
    title: "Bienvenue à la Récré !",
    subtitle: "Préparez votre journée en famille.",
    backgroundFrom: "#123363",
    backgroundVia: "#1764a1",
    backgroundTo: "#188679",
    backgroundImageUrl: "",
    decoration: "none",
    eyebrowColor: "#fef08a",
    titleColor: "#ffffff",
    subtitleColor: "#eff6ff",
    mascotImageUrl: "/home-mascotte.png",
    logoImageUrl: "/logo-recre.png",
    logoGlowColor: "rgba(255,255,255,0.16)",
    typography: {
      bodyFont: "system",
      headingFont: "rounded",
    },
    layout: {
      heading: {
        visible: true,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      },
      installButton: {
        visible: true,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      },
      mascot: {
        visible: true,
        offsetX: 0,
        offsetY: 0,
        scale: 1.08,
      },
      buttons: {
        visible: true,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      },
      logo: {
        visible: true,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      },
    },
    buttons: buttonRecord((key) => ({
      ...DEFAULT_BUTTON_STYLE,
      label: HOME_BUTTONS[key].label,
      icon: HOME_BUTTONS[key].icon,
    })),
    buttonOrder: HOME_BUTTON_ORDER,
  },
  map: {
    attractionIconUrl: "/attraction-map-icon.png",
    pointIcons: {
      attraction: "/attraction-map-icon.png",
      restaurant: "",
      shop: "",
      toilet: "",
      first_aid: "",
      parking: "",
      show: "",
    },
    pointColors: {
      attraction: "#ef4444",
      restaurant: "#f97316",
      shop: "#a855f7",
      toilet: "#3b82f6",
      first_aid: "#16a34a",
      parking: "#1e293b",
      show: "#ec4899",
    },
  },
}

function mergeRecord<T extends Record<string, any>>(
  defaults: T,
  custom?: Partial<T> | null
) {
  return {
    ...defaults,
    ...(custom || {}),
  }
}

export function mergeAppearanceSettings(
  settings?: AppearanceOverrides | null
): AppearanceSettings {
  const home = settings?.home || {}
  const map: Partial<AppearanceSettings["map"]> = settings?.map || {}

  return {
    home: {
      ...DEFAULT_APPEARANCE_SETTINGS.home,
      ...home,
      typography: {
        ...DEFAULT_APPEARANCE_SETTINGS.home.typography,
        ...home.typography,
      },
      layout: {
        heading: {
          ...DEFAULT_APPEARANCE_SETTINGS.home.layout.heading,
          ...home.layout?.heading,
        },
        installButton: {
          ...DEFAULT_APPEARANCE_SETTINGS.home.layout.installButton,
          ...home.layout?.installButton,
        },
        mascot: {
          ...DEFAULT_APPEARANCE_SETTINGS.home.layout.mascot,
          ...home.layout?.mascot,
        },
        buttons: {
          ...DEFAULT_APPEARANCE_SETTINGS.home.layout.buttons,
          ...home.layout?.buttons,
        },
        logo: {
          ...DEFAULT_APPEARANCE_SETTINGS.home.layout.logo,
          ...home.layout?.logo,
        },
      },
      backgroundImageUrl: home.backgroundImageUrl ?? "",
      decoration: home.decoration === "snow" || home.decoration === "leaves" || home.decoration === "sparkles"
        ? home.decoration
        : "none",
      buttons: buttonRecord((key) => {
        const defaults = DEFAULT_APPEARANCE_SETTINGS.home.buttons[key]
        const custom = home.buttons?.[key]

        return {
          ...defaults,
          ...custom,
          icon: custom?.icon && Object.hasOwn(HOME_BUTTON_ICONS, custom.icon)
            ? custom.icon
            : defaults.icon,
          iconColor: custom?.iconColor || custom?.textColor || defaults.iconColor,
        }
      }),
      buttonOrder: normalizeHomeButtonOrder(home.buttonOrder),
    },
    map: {
      ...DEFAULT_APPEARANCE_SETTINGS.map,
      ...map,
      pointIcons: mergeRecord(
        DEFAULT_APPEARANCE_SETTINGS.map.pointIcons,
        map.pointIcons
      ),
      pointColors: mergeRecord(
        DEFAULT_APPEARANCE_SETTINGS.map.pointColors,
        map.pointColors
      ),
    },
  }
}

export function normalizeHomeButtonOrder(order?: unknown) {
  const known = new Set<string>(HOME_BUTTON_ORDER)
  const usable = Array.isArray(order)
    ? order.filter((key): key is HomeButtonKey => typeof key === "string" && known.has(key))
    : []

  return [...new Set([...usable, ...HOME_BUTTON_ORDER])]
}

export function swapHomeButtons(order: HomeButtonKey[], from: HomeButtonKey, to: HomeButtonKey) {
  if (from === to || !order.includes(from) || !order.includes(to)) return order

  return order.map((key) => (key === from ? to : key === to ? from : key))
}

export function isDefaultAppearance(settings: AppearanceSettings) {
  return (
    JSON.stringify(settings) === JSON.stringify(DEFAULT_APPEARANCE_SETTINGS)
  )
}
