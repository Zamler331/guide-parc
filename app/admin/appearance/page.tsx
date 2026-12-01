import AppearanceEditor from "@/components/appearance/AppearanceEditor"
import { getAppearanceSettings } from "@/lib/appearance"
import {
  getDefaultVisualProfile,
  getVisualProfiles,
} from "@/lib/visual-profiles"

export default async function AdminAppearancePage() {
  const settings = await getAppearanceSettings()
  const profiles = await getVisualProfiles()
  const visualProfiles =
    profiles.length > 0 ? profiles : [getDefaultVisualProfile(settings)]

  return (
    <div data-appearance-workspace className="space-y-3">
      <h1 className="text-2xl font-black text-slate-950">Atelier d’apparence</h1>

      <AppearanceEditor settings={settings} profiles={visualProfiles} />
    </div>
  )
}
