"use client"

import { useRef, useState } from "react"
import type { PointerEvent, ReactNode } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"
import HomeLayout, { HomeShortcutFace, homeElementStyle } from "@/components/home/HomeLayout"
import TodayOpeningCard from "@/components/opening/TodayOpeningCard"
import HomeBuilderEditor from "./HomeBuilderEditor"
import Card from "@/components/ui/Card"
import PrimaryButton from "@/components/ui/PrimaryButton"
import { saveToCache } from "@/lib/offline-cache"
import { createSupabaseAuthClient } from "@/lib/supabase-auth-client"
import { homeBuilderAssetNames, normalizeHomeBuilder } from "@/lib/home-builder"
import { getHomePreviewUrls } from "@/lib/home-media-library"
import {
  APPEARANCE_CACHE_KEY,
  AppearanceSettings,
  DEFAULT_APPEARANCE_SETTINGS,
  FontChoice,
  HOME_BUTTONS,
  HOME_BUTTON_ICONS,
  HomeButtonAppearance,
  HomeButtonIcon,
  HomeButtonKey,
  HomeDecoration,
  HomeElementAppearance,
  MAP_POINT_TYPES,
  VisualProfile,
  VisualProfileStatus,
  mergeAppearanceSettings,
  swapHomeButtons,
} from "@/lib/appearance-defaults"

type AppearanceSection = "builder" | "studio" | "home" | "map"

type VisualProfileRow = {
  id: string
  name: string
  status: VisualProfileStatus
  settings?: Partial<AppearanceSettings> | null
  created_at?: string | null
  updated_at?: string | null
  published_at?: string | null
}

const FONT_OPTIONS: Array<{ value: FontChoice; label: string }> = [
  { value: "system", label: "Simple" },
  { value: "rounded", label: "Ronde" },
  { value: "serif", label: "Classique" },
  { value: "mono", label: "Technique" },
]

const HOME_ELEMENTS: Array<{
  key: keyof AppearanceSettings["home"]["layout"]
  label: string
}> = [
  { key: "heading", label: "Textes d'accueil" },
  { key: "installButton", label: "Bouton installer" },
  { key: "mascot", label: "Image principale" },
  { key: "buttons", label: "Boutons" },
  { key: "logo", label: "Logo" },
]

function rowToProfile(row: VisualProfileRow): VisualProfile {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    settings: mergeAppearanceSettings(row.settings),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
  }
}

function prepareSettings(settings: AppearanceSettings) {
  const merged = mergeAppearanceSettings(settings)
  if (merged.home.builder) merged.home.builder = normalizeHomeBuilder(merged.home.builder)
  return merged
}

function statusLabel(status: VisualProfileStatus) {
  if (status === "published") return "Publie"
  if (status === "archived") return "Archive"
  return "Brouillon"
}

export default function AppearanceEditor({
  settings,
  profiles,
}: {
  settings: AppearanceSettings
  profiles: VisualProfile[]
}) {
  const router = useRouter()
  const initialProfiles = profiles.length
    ? profiles
    : [
        {
          id: "default",
          name: "Style par defaut",
          status: "published" as const,
          settings,
        },
      ]
  const firstProfile =
    initialProfiles.find((profile) => profile.status === "draft") ||
    initialProfiles.find((profile) => profile.status === "published") ||
    initialProfiles[0]

  const [profileList, setProfileList] = useState(initialProfiles)
  const [activeId, setActiveId] = useState(firstProfile.id)
  const [appearance, setAppearance] = useState(() =>
    prepareSettings(firstProfile.settings)
  )
  const [section, setSection] = useState<AppearanceSection>("builder")
  const [selectedShortcut, setSelectedShortcut] = useState<HomeButtonKey>("map")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")

  const activeProfile =
    profileList.find((profile) => profile.id === activeId) || profileList[0]

  function selectProfile(id: string) {
    const nextProfile = profileList.find((profile) => profile.id === id)
    if (!nextProfile) return

    setActiveId(id)
    setAppearance(prepareSettings(nextProfile.settings))
    setMessage("")
  }

  function updateActiveProfile(profile: VisualProfile) {
    setProfileList((current) => {
      const exists = current.some((item) => item.id === profile.id)
      return exists
        ? current.map((item) => (item.id === profile.id ? profile : item))
        : [profile, ...current]
    })
    setActiveId(profile.id)
    setAppearance(prepareSettings(profile.settings))
  }

  function updateHome<Key extends keyof AppearanceSettings["home"]>(
    key: Key,
    value: AppearanceSettings["home"][Key]
  ) {
    setAppearance((current) => ({
      ...current,
      home: {
        ...current.home,
        [key]: value,
      },
    }))
  }

  function updateTypography(field: "bodyFont" | "headingFont", value: FontChoice) {
    setAppearance((current) => ({
      ...current,
      home: {
        ...current.home,
        typography: {
          ...current.home.typography,
          [field]: value,
        },
      },
    }))
  }

  function updateHomeElement(
    key: keyof AppearanceSettings["home"]["layout"],
    value: HomeElementAppearance
  ) {
    setAppearance((current) => ({
      ...current,
      home: {
        ...current.home,
        layout: {
          ...current.home.layout,
          [key]: value,
        },
      },
    }))
  }

  function updateHomeButton<Field extends keyof HomeButtonAppearance>(
    key: HomeButtonKey,
    field: Field,
    value: HomeButtonAppearance[Field]
  ) {
    setAppearance((current) => ({
      ...current,
      home: {
        ...current.home,
        buttons: {
          ...current.home.buttons,
          [key]: {
            ...current.home.buttons[key],
            [field]: value,
          },
        },
      },
    }))
  }

  function reorderShortcuts(from: HomeButtonKey, to: HomeButtonKey) {
    setAppearance((current) => ({
      ...current,
      home: {
        ...current.home,
        buttonOrder: swapHomeButtons(current.home.buttonOrder, from, to),
      },
    }))
  }

  function updateMapColor(key: string, value: string) {
    setAppearance((current) => ({
      ...current,
      map: {
        ...current.map,
        pointColors: {
          ...current.map.pointColors,
          [key]: value,
        },
      },
    }))
  }

  function updateMapIcon(key: string, value: string) {
    setAppearance((current) => ({
      ...current,
      map: {
        ...current.map,
        pointIcons: {
          ...current.map.pointIcons,
          [key]: value,
        },
        attractionIconUrl:
          key === "attraction" ? value : current.map.attractionIconUrl,
      },
    }))
  }

  async function saveDraft() {
    setSaving(true)
    setMessage("")

    const supabase = createSupabaseAuthClient()
    const nextSettings = prepareSettings(appearance)
    const shouldCreateDraft =
      activeProfile.id === "default" || activeProfile.status === "published"

    if (shouldCreateDraft) {
      const { data, error } = (await supabase
        .from("app_visual_profiles")
        .insert({
          name:
            activeProfile.status === "published"
              ? `Brouillon - ${activeProfile.name}`
              : "Nouveau profil",
          status: "draft",
          settings: nextSettings,
        })
        .select("id,name,status,settings,created_at,updated_at,published_at")
        .single()) as { data: VisualProfileRow | null; error: any }

      setSaving(false)

      if (error || !data) {
        setMessage("Impossible d'enregistrer le brouillon pour le moment.")
        return
      }

      updateActiveProfile(rowToProfile(data))
      setMessage("Brouillon cree. Rien n'est visible cote visiteur.")
      router.refresh()
      return
    }

    const { data, error } = (await supabase
      .from("app_visual_profiles")
      .update({
        settings: nextSettings,
        updated_at: new Date().toISOString(),
      })
      .eq("id", activeProfile.id)
      .select("id,name,status,settings,created_at,updated_at,published_at")
      .single()) as { data: VisualProfileRow | null; error: any }

    setSaving(false)

    if (error || !data) {
      setMessage("Impossible d'enregistrer le brouillon pour le moment.")
      return
    }

    updateActiveProfile(rowToProfile(data))
    setMessage("Brouillon enregistre. Il n'est pas encore publie.")
    router.refresh()
  }

  async function createProfile() {
    const name = window.prompt("Nom du nouveau profil", "Profil saisonnier")
    if (!name) return

    setSaving(true)
    setMessage("")

    const supabase = createSupabaseAuthClient()
    const { data, error } = (await supabase
      .from("app_visual_profiles")
      .insert({
        name,
        status: "draft",
        settings: prepareSettings(appearance),
      })
      .select("id,name,status,settings,created_at,updated_at,published_at")
      .single()) as { data: VisualProfileRow | null; error: any }

    setSaving(false)

    if (error || !data) {
      setMessage("Impossible de creer ce profil.")
      return
    }

    updateActiveProfile(rowToProfile(data))
    setMessage("Profil cree en brouillon.")
    router.refresh()
  }

  async function publishProfile() {
    if (activeProfile.id === "default" || activeProfile.status === "archived") {
      setMessage("Ce profil doit etre enregistre en brouillon avant publication.")
      return
    }

    const nextSettings = prepareSettings(appearance)
    const builder = nextSettings.home.builder
    if (builder?.background.video && !builder.background.image) {
      setMessage("Choisis une image de remplacement pour la vidéo avant de publier.")
      return
    }

    setSaving(true)
    setMessage("")

    const assets = homeBuilderAssetNames(builder || null)
    if (assets.length) {
      try {
        const urls = await getHomePreviewUrls(assets)
        if (assets.some((asset) => !urls[asset])) throw new Error("Media unavailable")
      } catch {
        setSaving(false)
        setMessage("Publication interrompue : au moins un média du profil est indisponible.")
        return
      }
    }

    const supabase = createSupabaseAuthClient()
    const previous = profileList.find((profile) => profile.status === "published" && profile.id !== activeProfile.id && profile.id !== "default")
    const { error: unpublishError } = await supabase
      .from("app_visual_profiles")
      .update({ status: "draft", published_at: null })
      .eq("status", "published")
      .neq("id", activeProfile.id)

    if (unpublishError) {
      setSaving(false)
      setMessage("Impossible de remplacer le profil publié pour le moment.")
      return
    }
    const { data, error } = (await supabase
      .from("app_visual_profiles")
      .update({
        status: "published",
        settings: nextSettings,
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", activeProfile.id)
      .select("id,name,status,settings,created_at,updated_at,published_at")
      .single()) as { data: VisualProfileRow | null; error: any }

    setSaving(false)

    if (error || !data) {
      const restored = previous ? await supabase.from("app_visual_profiles")
        .update({ status: "published", published_at: previous.publishedAt }).eq("id", previous.id).eq("status", "draft") : null
      setMessage(restored?.error ? "La publication a échoué. Vérifie le profil actif avant de réessayer." : "Impossible de publier ce profil pour le moment.")
      return
    }

    const publishedProfile = rowToProfile(data)
    setProfileList((current) =>
      current.map((profile) =>
        profile.id === publishedProfile.id
          ? publishedProfile
          : profile.status === "published"
            ? { ...profile, status: "draft", publishedAt: null }
            : profile
      )
    )
    setActiveId(publishedProfile.id)
    setAppearance(publishedProfile.settings)
    if (!builder) saveToCache(APPEARANCE_CACHE_KEY, publishedProfile.settings)
    setMessage("Profil publie. Il sera utilise par les visiteurs.")
    router.refresh()
  }

  async function archiveProfile() {
    if (activeProfile.status === "published") {
      setMessage("Publiez un autre profil avant d'archiver celui-ci.")
      return
    }
    if (activeProfile.id === "default") return

    setSaving(true)
    const supabase = createSupabaseAuthClient()
    const { data, error } = (await supabase
      .from("app_visual_profiles")
      .update({
        status: "archived",
        updated_at: new Date().toISOString(),
      })
      .eq("id", activeProfile.id)
      .select("id,name,status,settings,created_at,updated_at,published_at")
      .single()) as { data: VisualProfileRow | null; error: any }

    setSaving(false)

    if (error || !data) {
      setMessage("Impossible d'archiver ce profil.")
      return
    }

    updateActiveProfile(rowToProfile(data))
    setMessage("Profil archive.")
    router.refresh()
  }

  return (
    <div className="space-y-3">
      <div className="min-w-0 space-y-3">
        <ProfileBar
          profiles={profileList}
          activeProfile={activeProfile}
          onSelectProfile={selectProfile}
          onCreateProfile={createProfile}
          onSaveDraft={saveDraft}
          onPublishProfile={publishProfile}
          onArchiveProfile={archiveProfile}
          saving={saving}
        />

        {message && (
          <p role="status" className="rounded-lg bg-gray-100 px-4 py-3 text-sm font-bold text-gray-700">
            {message}
          </p>
        )}

        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 pb-2">
            <TabButton active={section === "builder"} onClick={() => setSection("builder")}>
              Constructeur
            </TabButton>
            <TabButton
              active={section === "studio"}
              onClick={() => setSection("studio")}
            >
              Mise en page classique
            </TabButton>
            <TabButton active={section === "home"} onClick={() => setSection("home")}>
              Style classique
            </TabButton>
            <TabButton active={section === "map"} onClick={() => setSection("map")}>
              Icônes de carte
            </TabButton>
        </div>
      </div>

      {section === "builder" ? (
        <HomeBuilderEditor key={activeProfile.id} home={appearance.home} onChange={(builder) => updateHome("builder", builder)} disabled={saving} />
      ) : <div className={`grid gap-5 ${section === "map" ? "" : "xl:grid-cols-[minmax(0,1fr)_23rem]"}`}>
      <div className="min-w-0 space-y-5">
        {section === "studio" && (
          <StudioForm
            appearance={appearance}
            updateTypography={updateTypography}
            updateHomeElement={updateHomeElement}
          />
        )}

        {section === "home" && (
          <HomeAppearanceForm
            appearance={appearance}
            updateHome={updateHome}
          />
        )}

        {section === "map" && (
          <MapAppearanceForm
            appearance={appearance}
            updateMapColor={updateMapColor}
            updateMapIcon={updateMapIcon}
          />
        )}
      </div>

      {section !== "map" && <aside className="min-w-0 space-y-4">
        <HomePreview
          appearance={appearance}
          updateHomeElement={updateHomeElement}
          selectedShortcut={selectedShortcut}
          onSelectShortcut={setSelectedShortcut}
          onReorder={reorderShortcuts}
        />

        <ShortcutSettings
          home={appearance.home}
          selected={selectedShortcut}
          onSelect={setSelectedShortcut}
          onReorder={reorderShortcuts}
          onChange={updateHomeButton}
        />

        <Card className="p-4">
          <p className="text-sm font-bold text-gray-700">
            Le visiteur ne recoit que le profil publie. Les brouillons restent
            invisibles et peuvent etre prepares tranquillement.
          </p>
        </Card>

      </aside>}
      </div>}
    </div>
  )
}

function ProfileBar({
  profiles,
  activeProfile,
  onSelectProfile,
  onCreateProfile,
  onSaveDraft,
  onPublishProfile,
  onArchiveProfile,
  saving,
}: {
  profiles: VisualProfile[]
  activeProfile: VisualProfile
  onSelectProfile: (id: string) => void
  onCreateProfile: () => void
  onSaveDraft: () => void
  onPublishProfile: () => void
  onArchiveProfile: () => void
  saving: boolean
}) {
  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase text-gray-400">
            Profil visuel
          </p>
          <select
            value={activeProfile.id}
            onChange={(event) => onSelectProfile(event.target.value)}
            className="mt-2 min-h-12 w-full rounded-2xl border border-gray-200 bg-white px-4 text-sm font-black text-gray-900 outline-none focus:border-gray-900"
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name} - {statusLabel(profile.status)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCreateProfile}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-black text-gray-700"
          >
            Nouveau
          </button>
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={saving}
            className="rounded-2xl bg-gray-950 px-4 py-3 text-sm font-black text-white disabled:opacity-50"
          >
            {saving ? "Enregistrement..." : "Sauver brouillon"}
          </button>
          <button
            type="button"
            onClick={onPublishProfile}
            disabled={saving}
            className="rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-black text-white disabled:opacity-50"
          >
            Publier
          </button>
          <button
            type="button"
            onClick={onArchiveProfile}
            disabled={saving || activeProfile.status === "published"}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-black text-gray-500 disabled:opacity-40"
          >
            Archiver
          </button>
        </div>
      </div>
    </Card>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-sm font-black ${
        active ? "bg-gray-950 text-white" : "bg-gray-100 text-gray-600"
      }`}
    >
      {children}
    </button>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="text-xs font-black uppercase text-gray-400">
        {label}
      </span>
      <div className="mt-2">{children}</div>
    </label>
  )
}

function TextInput({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full min-w-0 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none focus:border-gray-900"
    />
  )
}

function ColorInput({
  value,
  onChange,
  compact = false,
}: {
  value: string
  onChange: (value: string) => void
  compact?: boolean
}) {
  return (
    <div className={compact ? "flex flex-col items-start gap-1.5 [&_input:not([type=color])]:px-2" : "flex items-center gap-3"}>
      <input
        type="color"
        value={value.startsWith("#") ? value : "#ffffff"}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-14 cursor-pointer rounded-xl border border-gray-200 bg-white p-1"
      />
      <TextInput value={value} onChange={onChange} />
    </div>
  )
}

function RangeInput({
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-gray-950"
      />
      <span className="w-12 text-right text-xs font-black text-gray-500">
        {value}
      </span>
    </div>
  )
}

function StudioForm({
  appearance,
  updateTypography,
  updateHomeElement,
}: {
  appearance: AppearanceSettings
  updateTypography: (field: "bodyFont" | "headingFont", value: FontChoice) => void
  updateHomeElement: (
    key: keyof AppearanceSettings["home"]["layout"],
    value: HomeElementAppearance
  ) => void
}) {
  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="text-xl font-black text-gray-950">Polices</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="Police generale">
            <select
              value={appearance.home.typography.bodyFont}
              onChange={(event) =>
                updateTypography("bodyFont", event.target.value as FontChoice)
              }
              className="min-h-12 w-full rounded-2xl border border-gray-200 bg-white px-4 text-sm font-black text-gray-900"
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Police des titres">
            <select
              value={appearance.home.typography.headingFont}
              onChange={(event) =>
                updateTypography("headingFont", event.target.value as FontChoice)
              }
              className="min-h-12 w-full rounded-2xl border border-gray-200 bg-white px-4 text-sm font-black text-gray-900"
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-black text-gray-950">Elements accueil</h2>
        <div className="mt-4 grid gap-4">
          {HOME_ELEMENTS.map((item) => {
            const element = appearance.home.layout[item.key]

            return (
              <div key={item.key} className="rounded-2xl bg-gray-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-black text-gray-900">{item.label}</h3>
                  <label className="flex items-center gap-2 text-xs font-black uppercase text-gray-500">
                    <input
                      type="checkbox"
                      checked={element.visible}
                      onChange={(event) =>
                        updateHomeElement(item.key, {
                          ...element,
                          visible: event.target.checked,
                        })
                      }
                    />
                    Visible
                  </label>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <Field label="Deplacement horizontal">
                    <RangeInput
                      value={element.offsetX}
                      min={-80}
                      max={80}
                      onChange={(value) =>
                        updateHomeElement(item.key, {
                          ...element,
                          offsetX: value,
                        })
                      }
                    />
                  </Field>
                  <Field label="Deplacement vertical">
                    <RangeInput
                      value={element.offsetY}
                      min={-70}
                      max={70}
                      onChange={(value) =>
                        updateHomeElement(item.key, {
                          ...element,
                          offsetY: value,
                        })
                      }
                    />
                  </Field>
                  <Field label="Taille">
                    <RangeInput
                      value={element.scale}
                      min={0.75}
                      max={1.35}
                      step={0.01}
                      onChange={(value) =>
                        updateHomeElement(item.key, {
                          ...element,
                          scale: value,
                        })
                      }
                    />
                  </Field>
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}

function HomeAppearanceForm({
  appearance,
  updateHome,
}: {
  appearance: AppearanceSettings
  updateHome: <Key extends keyof AppearanceSettings["home"]>(
    key: Key,
    value: AppearanceSettings["home"][Key]
  ) => void
}) {
  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="text-xl font-black text-gray-950">Textes accueil</h2>
        <div className="mt-4 grid gap-4">
          <Field label="Petit titre">
            <TextInput
              value={appearance.home.eyebrowText}
              onChange={(value) => updateHome("eyebrowText", value)}
            />
          </Field>
          <Field label="Titre principal">
            <TextInput
              value={appearance.home.title}
              onChange={(value) => updateHome("title", value)}
            />
          </Field>
          <Field label="Sous-titre">
            <TextInput
              value={appearance.home.subtitle}
              onChange={(value) => updateHome("subtitle", value)}
            />
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-black text-gray-950">Fond et couleurs</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Field label="Image de fond">
            <TextInput
              value={appearance.home.backgroundImageUrl}
              onChange={(value) => updateHome("backgroundImageUrl", value)}
              placeholder="https://..."
            />
          </Field>
          <Field label="Décor saisonnier">
            <select
              value={appearance.home.decoration}
              onChange={(event) => updateHome("decoration", event.target.value as HomeDecoration)}
              className="min-h-12 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-900"
            >
              <option value="none">Aucun</option>
              <option value="snow">Neige</option>
              <option value="leaves">Feuilles d'automne</option>
              <option value="sparkles">Étincelles</option>
            </select>
          </Field>
          <Field label="Couleur haute">
            <ColorInput
              value={appearance.home.backgroundFrom}
              onChange={(value) => updateHome("backgroundFrom", value)}
            />
          </Field>
          <Field label="Couleur milieu">
            <ColorInput
              value={appearance.home.backgroundVia}
              onChange={(value) => updateHome("backgroundVia", value)}
            />
          </Field>
          <Field label="Couleur basse">
            <ColorInput
              value={appearance.home.backgroundTo}
              onChange={(value) => updateHome("backgroundTo", value)}
            />
          </Field>
          <Field label="Petit titre">
            <ColorInput
              value={appearance.home.eyebrowColor}
              onChange={(value) => updateHome("eyebrowColor", value)}
            />
          </Field>
          <Field label="Titre">
            <ColorInput
              value={appearance.home.titleColor}
              onChange={(value) => updateHome("titleColor", value)}
            />
          </Field>
          <Field label="Sous-titre">
            <ColorInput
              value={appearance.home.subtitleColor}
              onChange={(value) => updateHome("subtitleColor", value)}
            />
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-black text-gray-950">Images accueil</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="Image principale">
            <TextInput
              value={appearance.home.mascotImageUrl}
              onChange={(value) => updateHome("mascotImageUrl", value)}
              placeholder="/home-mascotte.png"
            />
          </Field>
          <Field label="Logo">
            <TextInput
              value={appearance.home.logoImageUrl}
              onChange={(value) => updateHome("logoImageUrl", value)}
              placeholder="/logo-recre.png"
            />
          </Field>
          <Field label="Fondu autour du logo">
            <TextInput
              value={appearance.home.logoGlowColor}
              onChange={(value) => updateHome("logoGlowColor", value)}
              placeholder="rgba(255,255,255,0.16)"
            />
          </Field>
        </div>
      </Card>

    </div>
  )
}

function MapAppearanceForm({
  appearance,
  updateMapColor,
  updateMapIcon,
}: {
  appearance: AppearanceSettings
  updateMapColor: (key: string, value: string) => void
  updateMapIcon: (key: string, value: string) => void
}) {
  return (
    <Card className="p-5">
      <h2 className="text-xl font-black text-gray-950">Points de carte</h2>
      <p className="mt-1 text-sm font-bold text-gray-500">
        Laissez le champ icone vide pour garder le libelle court actuel.
      </p>

      <div className="mt-5 grid gap-4">
        {MAP_POINT_TYPES.map((type) => (
          <div
            key={type.value}
            className="grid gap-3 rounded-2xl bg-gray-50 p-4 md:grid-cols-[10rem_minmax(0,1fr)_12rem]"
          >
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white text-xs font-black text-white shadow"
                style={{
                  backgroundColor: appearance.map.pointColors[type.value],
                }}
              >
                {appearance.map.pointIcons[type.value] ? (
                  <img
                    src={appearance.map.pointIcons[type.value]}
                    alt=""
                    className="h-6 w-6 object-contain"
                  />
                ) : (
                  type.shortLabel
                )}
              </span>
              <p className="font-black text-gray-900">{type.label}</p>
            </div>

            <Field label="Icone">
              <TextInput
                value={appearance.map.pointIcons[type.value]}
                onChange={(value) => updateMapIcon(type.value, value)}
                placeholder={
                  type.value === "attraction"
                    ? "/attraction-map-icon.png"
                    : "Optionnel"
                }
              />
            </Field>

            <Field label="Couleur">
              <ColorInput
                value={appearance.map.pointColors[type.value]}
                onChange={(value) => updateMapColor(type.value, value)}
              />
            </Field>
          </div>
        ))}
      </div>
    </Card>
  )
}

function DraggablePreviewElement({
  element,
  className = "",
  onChange,
  children,
}: {
  element: HomeElementAppearance
  className?: string
  onChange: (element: HomeElementAppearance) => void
  children: ReactNode
}) {
  const drag = useRef<{ id: number; x: number; y: number; element: HomeElementAppearance } | null>(null)

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("button,input,select,textarea,a")) return
    event.preventDefault()
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, element }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  return (
    <div
      className={`touch-none cursor-move outline outline-2 outline-transparent hover:outline-white/70 ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={(event) => {
        const start = drag.current
        if (!start || start.id !== event.pointerId) return

        onChange({
          ...start.element,
          offsetX: Math.round(start.element.offsetX + event.clientX - start.x),
          offsetY: Math.round(start.element.offsetY + event.clientY - start.y),
        })
      }}
      onLostPointerCapture={() => { drag.current = null }}
      style={homeElementStyle(element)}
    >
      {children}
    </div>
  )
}

function HomePreview({
  appearance,
  updateHomeElement,
  selectedShortcut,
  onSelectShortcut,
  onReorder,
}: {
  appearance: AppearanceSettings
  updateHomeElement: (
    key: keyof AppearanceSettings["home"]["layout"],
    value: HomeElementAppearance
  ) => void
  selectedShortcut: HomeButtonKey
  onSelectShortcut: (key: HomeButtonKey) => void
  onReorder: (from: HomeButtonKey, to: HomeButtonKey) => void
}) {
  const home = appearance.home
  const preview = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; from: HomeButtonKey; x: number; y: number } | null>(null)
  const [dropTarget, setDropTarget] = useState<HomeButtonKey | null>(null)

  function getDropTarget(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return null

    const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLButtonElement>("[data-home-shortcut]")
    const key = tile?.dataset.homeShortcut as HomeButtonKey | undefined
    return tile && preview.current?.contains(tile) && key && key !== start.from ? key : null
  }

  function resetDrag() {
    drag.current = null
    setDropTarget(null)
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className="p-4">
        <p className="text-xs font-black uppercase text-gray-500">Aperçu mobile</p>
        <h2 className="mt-1 text-xl font-black text-gray-950">Accueil</h2>
      </div>
      <div ref={preview} className="mx-auto mb-4 h-[35rem] w-[22rem] max-w-[calc(100%_-_1.5rem)] overflow-hidden rounded-[1.35rem] border-4 border-gray-950 bg-white shadow-lg">
        <HomeLayout
          home={home}
          status={<TodayOpeningCard opening={null} />}
          install={<div className="rounded-lg border border-white/25 bg-white/15 px-3 py-2 text-sm font-bold">Installer l'application</div>}
          renderBlock={(key, className, content) => (
            <DraggablePreviewElement
              className={className}
              element={home.layout[key]}
              onChange={(element) => updateHomeElement(key, element)}
            >
              {content}
            </DraggablePreviewElement>
          )}
          renderShortcut={(key) => (
            <button
              key={key}
              type="button"
              data-home-shortcut={key}
              className={`touch-none cursor-grab outline-offset-2 focus-visible:outline-2 focus-visible:outline-white active:cursor-grabbing ${dropTarget === key ? "outline-2 outline-amber-300" : selectedShortcut === key ? "outline-2 outline-white" : ""}`}
              aria-pressed={selectedShortcut === key}
              onClick={() => onSelectShortcut(key)}
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return
                drag.current = { id: event.pointerId, from: key, x: event.clientX, y: event.clientY }
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerMove={(event) => setDropTarget(getDropTarget(event))}
              onPointerUp={(event) => {
                const target = getDropTarget(event)
                if (target) {
                  onReorder(key, target)
                  onSelectShortcut(key)
                }
                resetDrag()
              }}
              onLostPointerCapture={resetDrag}
            >
              <HomeShortcutFace home={home} shortcut={key} />
            </button>
          )}
        />
      </div>
    </Card>
  )
}

function ShortcutSettings({ home, selected, onSelect, onReorder, onChange }: {
  home: AppearanceSettings["home"]
  selected: HomeButtonKey
  onSelect: (key: HomeButtonKey) => void
  onReorder: (from: HomeButtonKey, to: HomeButtonKey) => void
  onChange: <Field extends keyof HomeButtonAppearance>(key: HomeButtonKey, field: Field, value: HomeButtonAppearance[Field]) => void
}) {
  const shortcut = home.buttons[selected]
  const index = home.buttonOrder.indexOf(selected)
  const inputClass = "min-h-11 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-900"
  const arrowClass = "grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-800 hover:bg-gray-100 disabled:opacity-35"

  return (
    <Card className="space-y-3 p-4">
      <h2 className="text-lg font-black text-gray-950">Raccourcis</h2>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Raccourci sélectionné">
            <select className={inputClass} value={selected} onChange={(event) => onSelect(event.target.value as HomeButtonKey)}>
              {home.buttonOrder.map((key, position) => <option key={key} value={key}>{position + 1}. {HOME_BUTTONS[key].label}</option>)}
            </select>
          </Field>
        </div>
        <button type="button" className={arrowClass} disabled={index <= 0} onClick={() => onReorder(selected, home.buttonOrder[index - 1])} aria-label="Déplacer vers la case précédente" title="Case précédente">
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button type="button" className={arrowClass} disabled={index >= home.buttonOrder.length - 1} onClick={() => onReorder(selected, home.buttonOrder[index + 1])} aria-label="Déplacer vers la case suivante" title="Case suivante">
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <Field label="Texte du bouton">
        <TextInput value={shortcut.label} onChange={(value) => onChange(selected, "label", value)} />
      </Field>
      <Field label="Icône">
        <select className={inputClass} value={shortcut.icon} onChange={(event) => onChange(selected, "icon", event.target.value as HomeButtonIcon)}>
          {Object.entries(HOME_BUTTON_ICONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Fond"><ColorInput compact value={shortcut.backgroundColor} onChange={(value) => onChange(selected, "backgroundColor", value)} /></Field>
        <Field label="Texte"><ColorInput compact value={shortcut.textColor} onChange={(value) => onChange(selected, "textColor", value)} /></Field>
        <Field label="Couleur icône"><ColorInput compact value={shortcut.iconColor} onChange={(value) => onChange(selected, "iconColor", value)} /></Field>
      </div>
      <Field label="Ombre">
        <TextInput value={shortcut.shadowColor} onChange={(value) => onChange(selected, "shadowColor", value)} />
      </Field>
    </Card>
  )
}
