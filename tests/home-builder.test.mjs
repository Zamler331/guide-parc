import assert from "node:assert/strict"
import test from "node:test"
import { DEFAULT_APPEARANCE_SETTINGS, mergeAppearanceSettings } from "../lib/appearance-defaults.ts"
import { createHomeTemplate, DEFAULT_HOME_BUILDER, fitHomeRect, getMediaName, homeBuilderAssetNames, newHomeBlock, normalizeHomeBuilder } from "../lib/home-builder.ts"

const png = "c1796a30-e961-42a4-98aa-b259b277ab77-logo.png"
const font = "c1796a30-e961-42a4-98aa-b259b277ab78-font.woff2"
const video = "c1796a30-e961-42a4-98aa-b259b277ab79-background.mp4"

test("existing profiles do not switch to the new renderer unless converted", () => {
  const legacy = mergeAppearanceSettings({ home: { title: "Mon ancien titre" } })
  assert.equal(normalizeHomeBuilder(legacy.home.builder), null)
  const template = createHomeTemplate(legacy.home)
  assert.equal(template.blocks.find((block) => block.id === "title").text, "Mon ancien titre")
  assert.equal(template.blocks.filter((block) => block.kind === "link").length, 6)
  assert.ok(template.blocks.some((block) => block.id === "install"))
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.home.builder, undefined)
})

test("normalizes malformed coordinates, duplicate blocks and unsupported values", () => {
  const block = { ...newHomeBlock("text", "a"), x: 91, y: -3, w: 60, h: 12, size: 60, color: "red", font: png }
  assert.deepEqual(fitHomeRect(block), { x: 40, y: 0, w: 60, h: 12 })
  const layout = normalizeHomeBuilder({ ...DEFAULT_HOME_BUILDER, blocks: [block, { ...block }, { ...block, id: "b", kind: "unsupported" }] })
  assert.equal(layout.blocks.length, 1)
  assert.equal(layout.blocks[0].size, 52)
  assert.equal(layout.blocks[0].font, "")
  assert.equal(layout.blocks[0].color, "#ffffff")
})

test("keeps poster and fonts in the offline media list but excludes video", () => {
  const builder = normalizeHomeBuilder({
    ...DEFAULT_HOME_BUILDER, font,
    background: { ...DEFAULT_HOME_BUILDER.background, image: png, video },
    blocks: [{ ...newHomeBlock("image", "a"), image: png }, { ...newHomeBlock("text", "b"), font }],
  })
  assert.deepEqual(homeBuilderAssetNames(builder, false), [png, font])
  assert.deepEqual(homeBuilderAssetNames(builder), [png, video, font])
  const cached = JSON.parse(JSON.stringify(mergeAppearanceSettings({ home: { builder } })))
  assert.deepEqual(normalizeHomeBuilder(cached.home.builder), builder)
  assert.equal(getMediaName("../draft.png"), null)
  assert.equal(getMediaName(png.replace(".png", ".svg")), null)
})
