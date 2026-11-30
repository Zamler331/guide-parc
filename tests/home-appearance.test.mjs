import assert from "node:assert/strict"
import test from "node:test"
import {
  HOME_BUTTON_ORDER,
  isDefaultAppearance,
  mergeAppearanceSettings,
  swapHomeButtons,
} from "../lib/appearance-defaults.ts"

test("old profiles keep their styling and gain the missing shortcuts", () => {
  const appearance = mergeAppearanceSettings({
    home: {
      title: "Bienvenue au parc",
      backgroundFrom: "#123456",
      layout: { logo: { offsetY: 8 } },
      buttons: { attractions: { label: "Maneges", textColor: "#ffffff" } },
    },
    map: { pointColors: { attraction: "#abcdef" } },
  })

  assert.deepEqual(appearance.home.buttonOrder, HOME_BUTTON_ORDER)
  assert.equal(appearance.home.title, "Bienvenue au parc")
  assert.equal(appearance.home.backgroundFrom, "#123456")
  assert.equal(appearance.home.layout.logo.offsetY, 8)
  assert.equal(appearance.home.layout.logo.visible, true)
  assert.equal(appearance.home.buttons.attractions.label, "Maneges")
  assert.equal(appearance.home.buttons.attractions.iconColor, "#ffffff")
  assert.equal(appearance.home.buttons.billetterie.icon, "ticket")
  assert.equal(appearance.home.buttons.restauration.icon, "food")
  assert.equal(appearance.map.pointColors.attraction, "#abcdef")
})

test("shortcut editing survives the JSON round trip used by profiles and the cache", () => {
  const appearance = mergeAppearanceSettings({
    home: {
      buttonOrder: ["billetterie", "map", "map", "inconnu"],
      decoration: "snow",
      backgroundImageUrl: "/fond-noel.png",
      buttons: { map: { label: "Le plan", icon: "compass", iconColor: "#ff0000" } },
    },
  })

  assert.deepEqual(appearance.home.buttonOrder, ["billetterie", "map", "horaires", "programme", "attractions", "restauration"])
  appearance.home.buttonOrder = swapHomeButtons(appearance.home.buttonOrder, "map", "restauration")
  assert.equal(appearance.home.buttonOrder[1], "restauration")
  assert.equal(appearance.home.buttonOrder[5], "map")
  assert.deepEqual(mergeAppearanceSettings(JSON.parse(JSON.stringify(appearance))), appearance)
})

test("unknown decorations and icons fall back to safe defaults", () => {
  assert.ok(isDefaultAppearance(mergeAppearanceSettings()))
  const appearance = mergeAppearanceSettings({ home: { decoration: "old", buttons: { map: { icon: "unknown" } } } })
  assert.equal(appearance.home.decoration, "none")
  assert.equal(appearance.home.buttons.map.icon, "map")
})
