"use client"

import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent, type ReactNode } from "react"
import { ArrowDown, ArrowUp, Copy, Image as ImageIcon, Layers, PanelTop, Plus, Redo2, Smartphone, Trash2, Type, Undo2, Upload, X } from "lucide-react"
import HomeBuilderCanvas from "@/components/home/HomeBuilderCanvas"
import TodayOpeningCard from "@/components/opening/TodayOpeningCard"
import { HOME_BUTTONS, HOME_BUTTON_ICONS, type AppearanceSettings } from "@/lib/appearance-defaults"
import { BLOCK_LABELS, DEFAULT_HOME_BUILDER, MAX_HOME_BLOCKS, createHomeTemplate, fitHomeRect, getMediaFormat, homeBuilderAssetNames, newHomeBlock, type BlockKind, type BuilderBlock, type HomeBuilder, type HomeRect, type MediaKind } from "@/lib/home-builder"
import { getHomePreviewUrls, listHomeMedia, MEDIA_ACCEPT, mediaLabel, uploadHomeMedia } from "@/lib/home-media-library"
import styles from "./HomeBuilderEditor.module.css"

const input = "min-h-9 w-full min-w-0 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-sky-600"
const control = "inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
const iconControl = `${control} w-9 shrink-0 px-0`
const navItems = ["Accueil", "Carte", "Attractions", "Programme", "Infos"]
const blockKinds = Object.keys(BLOCK_LABELS) as BlockKind[]
type Section = "blocks" | "media"
type Drag = { pointerId: number; block: BuilderBlock; startX: number; startY: number; width: number; height: number; mode: "move" | "resize"; rect: HomeRect | null }

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-700">{label}{children}</label>
}

function Color({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <Field label={label}>
    <input type="color" className={`${input} cursor-pointer px-1 py-1`} value={value || "#ffffff"} onChange={(event) => onChange(event.target.value)} />
  </Field>
}

function MediaSelect({ label, value, kind, files, onChange }: { label: string; value: string; kind: MediaKind; files: string[]; onChange: (value: string) => void }) {
  const options = files.filter((name) => getMediaFormat(name)?.[0] === kind)
  return <Field label={label}>
    <select className={input} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{kind === "font" ? "Par défaut" : "Aucun fichier"}</option>
      {value && !options.includes(value) && <option value={value}>{mediaLabel(value)}</option>}
      {options.map((name) => <option value={name} key={name}>{mediaLabel(name)}</option>)}
    </select>
  </Field>
}

function IconButton({ label, children, onClick, disabled }: { label: string; children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button type="button" className={iconControl} onClick={onClick} disabled={disabled} title={label} aria-label={label}>{children}</button>
}

export default function HomeBuilderEditor({ home, onChange, disabled }: {
  home: AppearanceSettings["home"]
  onChange: (value: HomeBuilder | null) => void
  disabled?: boolean
}) {
  const builder = home.builder ?? null
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [section, setSection] = useState<Section>("blocks")
  const [view, setView] = useState<"compact" | "standard">("standard")
  const [files, setFiles] = useState<string[]>([])
  const [mediaMessage, setMediaMessage] = useState("")
  const [uploading, setUploading] = useState(false)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [overflows, setOverflows] = useState<string[]>([])
  const [dragPreview, setDragPreview] = useState<{ id: string; rect: HomeRect } | null>(null)
  const [history, setHistory] = useState<{ past: (HomeBuilder | null)[]; next: (HomeBuilder | null)[] }>({ past: [], next: [] })
  const drag = useRef<Drag | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const hasBuilder = builder !== null
  const names = homeBuilderAssetNames(builder).join(",")
  const selected = builder?.blocks.find((block) => block.id === selectedId)

  useEffect(() => {
    if (!hasBuilder) return
    let active = true
    listHomeMedia().then((items) => { if (active) setFiles(items) }).catch(() => {
      if (active) setMediaMessage("La bibliothèque est indisponible. Vérifie que le stockage de l’atelier est configuré.")
    })
    return () => { active = false }
  }, [hasBuilder])

  useEffect(() => {
    if (!names) return
    let active = true
    getHomePreviewUrls(names.split(",")).then((items) => { if (active) setUrls(items) }).catch(() => {
      if (active) setMediaMessage("Certains médias ne sont pas accessibles en aperçu.")
    })
    return () => { active = false }
  }, [names])

  useEffect(() => {
    if (!builder || !stage.current) return
    const root = stage.current
    let active = true
    function check() {
      if (!active) return
      setOverflows([...root.querySelectorAll<HTMLElement>("[data-builder-block]")].flatMap((element) => {
        const content = element.querySelector<HTMLElement>("[data-builder-content]")
        const child = content?.firstElementChild
        if (!content || !child || child instanceof HTMLImageElement) return []
        const outer = content.getBoundingClientRect()
        const inner = child.getBoundingClientRect()
        const text = child.matches("[data-builder-fit]") ? child : child.querySelector("[data-builder-fit]")
        const textBox = text?.getBoundingClientRect()
        const clipped = content.scrollHeight > content.clientHeight + 2 || inner.top < outer.top - 2 || inner.bottom > outer.bottom + 2 || (textBox && (textBox.top < outer.top - 2 || textBox.bottom > outer.bottom + 2))
        return clipped && element.dataset.builderBlock ? [element.dataset.builderBlock] : []
      }))
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(root)
    document.fonts?.addEventListener("loadingdone", check)
    return () => { active = false; observer.disconnect(); document.fonts?.removeEventListener("loadingdone", check) }
  }, [builder, urls, view])

  function commit(value: HomeBuilder | null) {
    if (disabled) return
    setHistory((state) => ({ past: [...state.past.slice(-39), builder], next: [] }))
    onChange(value)
  }

  function undo() {
    if (disabled || !history.past.length) return
    onChange(history.past.at(-1) ?? null)
    setHistory({ past: history.past.slice(0, -1), next: [builder, ...history.next] })
  }

  function redo() {
    if (disabled || !history.next.length) return
    onChange(history.next[0])
    setHistory({ past: [...history.past, builder], next: history.next.slice(1) })
  }

  function updateBlock(id: string, value: Partial<BuilderBlock>) {
    if (!builder) return
    commit({ ...builder, blocks: builder.blocks.map((block) => block.id === id ? { ...block, ...value } : block) })
  }

  function addBlock(kind: BlockKind, copy?: BuilderBlock) {
    if (!builder || builder.blocks.length >= MAX_HOME_BLOCKS) return
    const id = crypto.randomUUID()
    const item = copy ? { ...copy, ...fitHomeRect({ ...copy, x: copy.x + 3, y: copy.y + 3 }), id } : newHomeBlock(kind, id)
    commit({ ...builder, blocks: [...builder.blocks, item] })
    setSelectedId(id)
  }

  function deleteBlock(id: string) {
    if (!builder) return
    commit({ ...builder, blocks: builder.blocks.filter((item) => item.id !== id) })
    setSelectedId(null)
  }

  function moveLayer(index: number, offset: number) {
    if (!builder) return
    const blocks = [...builder.blocks]
    const target = index + offset
    if (!blocks[target]) return
    const block = blocks[index]
    blocks[index] = blocks[target]
    blocks[target] = block
    commit({ ...builder, blocks })
  }

  function startDrag(event: PointerEvent<HTMLElement>, block: BuilderBlock, mode: Drag["mode"]) {
    if (disabled || !event.isPrimary || event.button !== 0 || !stage.current) return
    const { width, height } = stage.current.getBoundingClientRect()
    event.preventDefault()
    setSelectedId(block.id)
    stage.current.setPointerCapture(event.pointerId)
    drag.current = { pointerId: event.pointerId, block, startX: event.clientX, startY: event.clientY, width, height, mode, rect: null }
  }

  function moveDrag(event: PointerEvent) {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    const { block } = current
    const x = (event.clientX - current.startX) / current.width * 100
    const y = (event.clientY - current.startY) / current.height * 100
    const round = (value: number) => event.altKey ? value : Math.round(value)
    const rect = fitHomeRect(current.mode === "move" ? { ...block, x: round(block.x + x), y: round(block.y + y) }
      : { ...block, w: Math.min(100 - block.x, round(block.w + x)), h: Math.min(100 - block.y, round(block.h + y)) })
    current.rect = rect
    setDragPreview({ id: block.id, rect })
  }

  function stopDrag(event: PointerEvent, apply: boolean) {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    drag.current = null
    setDragPreview(null)
    if (apply && current.rect) updateBlock(current.block.id, current.rect)
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ""
    if (!file) return
    setUploading(true)
    setMediaMessage("")
    try {
      const name = await uploadHomeMedia(file)
      setFiles((items) => [name, ...items])
      setMediaMessage(`${mediaLabel(name)} ajouté à la bibliothèque.`)
    } catch (error) {
      setMediaMessage(error instanceof Error ? error.message : "L’import a échoué.")
    } finally {
      setUploading(false)
    }
  }

  if (!builder) return (
    <section className="grid min-h-[22rem] place-content-center gap-4 rounded-lg border border-slate-200 bg-slate-50 p-8 text-center">
      <PanelTop size={32} className="mx-auto text-slate-500" aria-hidden="true" />
      <h2 className="text-xl font-bold text-slate-950">Créer l’accueil</h2>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" disabled={disabled} className="min-h-10 rounded-md bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-700" onClick={() => commit(createHomeTemplate(home))}>Reprendre l’accueil actuel</button>
        <button type="button" disabled={disabled} className={control} onClick={() => commit(DEFAULT_HOME_BUILDER)}>Page vide</button>
      </div>
    </section>
  )

  const shown = dragPreview ? { ...builder, blocks: builder.blocks.map((block) => block.id === dragPreview.id ? { ...block, ...dragPreview.rect } : block) } : builder
  const activeIndex = builder.blocks.findIndex((block) => block.id === selectedId)
  const updateBackground = (value: Partial<HomeBuilder["background"]>) => commit({ ...builder, background: { ...builder.background, ...value } })

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5">
        <div className="flex items-center gap-1" aria-label="Historique">
          <IconButton label="Annuler" disabled={disabled || !history.past.length} onClick={undo}><Undo2 size={17} /></IconButton>
          <IconButton label="Rétablir" disabled={disabled || !history.next.length} onClick={redo}><Redo2 size={17} /></IconButton>
        </div>
        <div className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 p-0.5" aria-label="Format de l’aperçu">
          {(["compact", "standard"] as const).map((value) => (
            <button type="button" key={value} aria-pressed={view === value} onClick={() => setView(value)} className={`flex min-h-8 items-center gap-1.5 rounded px-2.5 text-xs font-semibold ${view === value ? "bg-white text-sky-800 shadow-sm" : "text-slate-600"}`}>
              <Smartphone size={13} aria-hidden="true" />{value === "compact" ? "Compact · 320 × 568" : "Standard · 390 × 844"}
            </button>
          ))}
        </div>
        <button type="button" className={control} onClick={() => setSelectedId(null)}><PanelTop size={16} aria-hidden="true" /> Fond de page</button>
      </div>

      <div className="grid min-w-0 lg:grid-cols-[minmax(10rem,0.75fr)_minmax(21rem,2fr)_minmax(14rem,1fr)]">
        <aside className="min-w-0 border-b border-slate-200 p-3 lg:border-b-0 lg:border-r">
          <div className="mb-3 grid grid-cols-2 gap-1" aria-label="Bibliothèque et calques">
            {(["blocks", "media"] as const).map((value) => <button key={value} aria-pressed={value === section} type="button" onClick={() => setSection(value)} className={`flex min-h-9 items-center justify-center gap-1 rounded-md text-xs font-semibold ${value === section ? "bg-sky-50 text-sky-800" : "text-slate-600 hover:bg-slate-100"}`}>
              {value === "blocks" ? <Layers size={15} /> : <ImageIcon size={15} />}{value === "blocks" ? "Blocs" : "Médias"}
            </button>)}
          </div>
          {section === "blocks" ? (
            <>
              <label className="relative flex min-h-9 items-center gap-2 rounded-md border border-dashed border-slate-300 px-2 text-sm font-semibold text-slate-700 focus-within:outline-2 focus-within:outline-sky-600">
                <Plus size={16} aria-hidden="true" /> Ajouter un bloc
                <select aria-label="Ajouter un bloc" className="absolute inset-0 w-full cursor-pointer opacity-0" value="" disabled={disabled || builder.blocks.length >= MAX_HOME_BLOCKS} onChange={(event) => { if (event.target.value) addBlock(event.target.value as BlockKind) }}>
                  <option value="" disabled>Ajouter un bloc</option>
                  {blockKinds.map((kind) => <option value={kind} key={kind}>{BLOCK_LABELS[kind]}</option>)}
                </select>
              </label>
              <ol className="mt-3 max-h-[34rem] space-y-0.5 overflow-auto" aria-label="Ordre des blocs">
                {builder.blocks.toReversed().map((block) => <li key={block.id}>
                  <button type="button" onClick={() => setSelectedId(block.id)} aria-pressed={selectedId === block.id} className={`flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-left text-xs ${selectedId === block.id ? "bg-sky-100 font-bold text-sky-900" : "text-slate-700 hover:bg-slate-100"}`}>
                    {block.kind === "text" ? <Type size={14} className="shrink-0" /> : block.kind === "image" ? <ImageIcon size={14} className="shrink-0" /> : <Layers size={14} className="shrink-0" />}
                    <span className="min-w-0 truncate">{block.text || BLOCK_LABELS[block.kind]}</span>
                  </button>
                </li>)}
              </ol>
            </>
          ) : (
            <>
              <label className={`${control} w-full cursor-pointer focus-within:outline-2 focus-within:outline-sky-600`}>
                <Upload size={15} aria-hidden="true" /> {uploading ? "Import…" : "Importer un fichier"}
                <input type="file" aria-label="Importer un fichier" accept={MEDIA_ACCEPT} disabled={uploading || disabled} className="sr-only" onChange={importFile} />
              </label>
              {mediaMessage && <p role="status" className="my-2 break-words text-xs text-slate-700">{mediaMessage}</p>}
              <ul className="mt-3 max-h-[32rem] divide-y divide-slate-100 overflow-auto text-xs text-slate-700">
                {files.map((name) => <li key={name} className="truncate py-2" title={mediaLabel(name)}>{mediaLabel(name)}</li>)}
              </ul>
            </>
          )}
        </aside>

        <div className="min-w-0 overflow-auto bg-slate-100 px-2 py-4 sm:px-4">
          <div className={styles.frame} data-view={view}>
          <div className={styles.phone}>
            <div ref={stage} className="min-h-0" onPointerMove={moveDrag} onPointerUp={(event) => stopDrag(event, true)} onPointerCancel={(event) => stopDrag(event, false)} onLostPointerCapture={(event) => stopDrag(event, false)} onKeyDown={(event) => {
              if (!selected || !event.key.startsWith("Arrow")) return
              const distance = event.shiftKey ? 5 : 1
              const x = event.key === "ArrowLeft" ? -distance : event.key === "ArrowRight" ? distance : 0
              const y = event.key === "ArrowUp" ? -distance : event.key === "ArrowDown" ? distance : 0
              event.preventDefault()
              updateBlock(selected.id, fitHomeRect({ ...selected, x: selected.x + x, y: selected.y + y }))
            }}>
              <HomeBuilderCanvas builder={shown} hours={<TodayOpeningCard opening={null} />} install={<div className="rounded-lg bg-white/90 p-2 text-center text-xs font-semibold text-slate-950">Installer l’application</div>} editor={{ selectedId, urls, onSelect: setSelectedId, onPointerDown: startDrag }} />
            </div>
            <div className="grid grid-cols-5 items-center border-t border-slate-200 px-1 text-center text-[10px] font-semibold text-slate-600" aria-hidden="true">
              {navItems.map((item, index) => <span key={item} className={index === 0 ? "text-blue-700" : ""}>{item}</span>)}
            </div>
          </div>
          </div>
          {overflows.length > 0 && <p role="status" className="mx-auto mt-3 max-w-[390px] rounded-md border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-900">Contenu coupé : {builder.blocks.filter((block) => overflows.includes(block.id)).map((block) => block.text || BLOCK_LABELS[block.kind]).join(", ")}.</p>}
        </div>

        <aside className="min-w-0 space-y-3 border-t border-slate-200 p-3 lg:border-t-0 lg:border-l">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-950">{BLOCK_LABELS[selected.kind]}</h3>
                <IconButton label="Fermer les réglages du bloc" onClick={() => setSelectedId(null)}><X size={15} /></IconButton>
              </div>
              <div className="flex flex-wrap gap-1">
                <IconButton label="Monter d’un calque" disabled={disabled || activeIndex === builder.blocks.length - 1} onClick={() => moveLayer(activeIndex, 1)}><ArrowUp size={16} /></IconButton>
                <IconButton label="Descendre d’un calque" disabled={disabled || activeIndex === 0} onClick={() => moveLayer(activeIndex, -1)}><ArrowDown size={16} /></IconButton>
                <IconButton label="Dupliquer le bloc" disabled={disabled || builder.blocks.length >= MAX_HOME_BLOCKS} onClick={() => addBlock(selected.kind, selected)}><Copy size={16} /></IconButton>
                <IconButton label="Supprimer le bloc" disabled={disabled} onClick={() => deleteBlock(selected.id)}><Trash2 size={16} /></IconButton>
              </div>
              <fieldset disabled={disabled} className="grid min-w-0 gap-3">
                <div className="grid grid-cols-2 gap-2">
                  {([["x", "Gauche (%)"], ["y", "Haut (%)"], ["w", "Largeur (%)"], ["h", "Hauteur (%)"]] as const).map(([key, label]) => <Field label={label} key={key}>
                    <input type="number" step="0.1" min={key === "w" ? 8 : key === "h" ? 4 : 0} max="100" className={input} value={(dragPreview?.id === selected.id ? dragPreview.rect : selected)[key]} onChange={(event) => { if (event.target.value !== "") updateBlock(selected.id, fitHomeRect({ ...selected, [key]: Number(event.target.value) })) }} />
                  </Field>)}
                </div>
                {selected.kind === "image" ? (<>
                  <MediaSelect kind="image" label="Image ou logo" value={selected.image} files={files} onChange={(image) => updateBlock(selected.id, { image })} />
                  <Field label="Texte alternatif"><input className={input} value={selected.text} maxLength={240} onChange={(event) => updateBlock(selected.id, { text: event.target.value })} /></Field>
                  <Field label="Ajustement"><select className={input} value={selected.fit} onChange={(event) => updateBlock(selected.id, { fit: event.target.value as BuilderBlock["fit"] })}><option value="contain">Image entière</option><option value="cover">Remplir</option></select></Field>
                </>) : null}
                {(selected.kind === "text" || selected.kind === "link") && (<>
                  <Field label="Texte"><textarea className={input} value={selected.text} rows={2} maxLength={240} onChange={(event) => updateBlock(selected.id, { text: event.target.value })} /></Field>
                  <MediaSelect kind="font" label="Police du bloc" value={selected.font} files={files} onChange={(font) => updateBlock(selected.id, { font })} />
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Taille"><input type="number" min="10" max="52" className={input} value={selected.size} onChange={(event) => { if (event.target.value !== "") updateBlock(selected.id, { size: Number(event.target.value) }) }} /></Field>
                    <Field label="Graisse"><select className={input} value={selected.weight} onChange={(event) => updateBlock(selected.id, { weight: Number(event.target.value) })}><option value={400}>Normal</option><option value={700}>Gras</option><option value={800}>Très gras</option></select></Field>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Color label="Couleur du texte" value={selected.color} onChange={(color) => updateBlock(selected.id, { color })} />
                    <Color label="Fond du bloc" value={selected.fill} onChange={(fill) => updateBlock(selected.id, { fill })} />
                  </div>
                  <button type="button" className="justify-self-start text-xs font-semibold text-sky-800 underline" onClick={() => updateBlock(selected.id, { fill: "" })}>Retirer le fond</button>
                </>)}
                {selected.kind === "text" && <Field label="Alignement"><select className={input} value={selected.align} onChange={(event) => updateBlock(selected.id, { align: event.target.value as BuilderBlock["align"] })}><option value="left">Gauche</option><option value="center">Centre</option><option value="right">Droite</option></select></Field>}
                {selected.kind === "link" && (<>
                  <Field label="Destination"><select className={input} value={selected.destination} onChange={(event) => updateBlock(selected.id, { destination: event.target.value as BuilderBlock["destination"] })}>{Object.entries(HOME_BUTTONS).map(([key, target]) => <option key={key} value={key}>{target.label}</option>)}<option value="infos">Infos</option></select></Field>
                  <Field label="Icône"><select className={input} value={selected.icon} onChange={(event) => updateBlock(selected.id, { icon: event.target.value as BuilderBlock["icon"] })}><option value="none">Aucune</option>{Object.entries(HOME_BUTTON_ICONS).map(([key, value]) => <option value={key} key={key}>{value}</option>)}</select></Field>
                </>)}
              </fieldset>
            </>
          ) : (
            <fieldset disabled={disabled} className="grid min-w-0 gap-3">
              <h3 className="text-sm font-bold text-slate-950">Fond et typographie</h3>
              <div className="grid grid-cols-2 gap-2">
                <Color label="Couleur haute" value={builder.background.from} onChange={(from) => updateBackground({ from })} />
                <Color label="Couleur basse" value={builder.background.to} onChange={(to) => updateBackground({ to })} />
              </div>
              <MediaSelect label={builder.background.video ? "Image de remplacement" : "Photo de fond"} kind="image" value={builder.background.image} files={files} onChange={(image) => updateBackground({ image })} />
              <MediaSelect label="Vidéo de fond" kind="video" value={builder.background.video} files={files} onChange={(video) => updateBackground({ video })} />
              {builder.background.video && !builder.background.image && <p className="text-xs font-semibold text-amber-800">Choisis une image de remplacement avant de publier.</p>}
              <Field label={`Assombrissement : ${builder.background.overlay} %`}>
                <input type="range" min="0" max="85" value={builder.background.overlay} onChange={(event) => updateBackground({ overlay: Number(event.target.value) })} />
              </Field>
              <MediaSelect label="Police de la page" kind="font" value={builder.font} files={files} onChange={(font) => commit({ ...builder, font })} />
              <button type="button" className={control} onClick={() => { if (window.confirm("Revenir à l’accueil classique pour ce brouillon ?")) commit(null) }}>Revenir à l’accueil classique</button>
            </fieldset>
          )}
          {(section !== "media" && mediaMessage) && <p role="status" className="text-xs text-slate-600">{mediaMessage}</p>}
        </aside>
      </div>
    </section>
  )
}
