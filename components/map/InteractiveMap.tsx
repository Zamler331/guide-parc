"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch"
import { useAppearance } from "@/components/appearance/AppearanceContext"
import { getEffectiveOpeningDisplay } from "@/lib/opening-display"

const TYPES = [
  { value: "all", label: "Tous", shortLabel: "Tous" },
  { value: "attraction", label: "Attractions", shortLabel: "Attr." },
  { value: "restaurant", label: "Restauration", shortLabel: "Food" },
  { value: "shop", label: "Boutiques", shortLabel: "Shop" },
  { value: "toilet", label: "Toilettes", shortLabel: "WC" },
  { value: "first_aid", label: "Secours", shortLabel: "SOS" },
  { value: "parking", label: "Parking", shortLabel: "P" },
  { value: "show", label: "Spectacles", shortLabel: "Show" },
]

const CLUSTER_FADE_START = 1.45
const CLUSTER_FADE_END = 2.05

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function smoothStep(value: number, start: number, end: number) {
  const progress = clamp((value - start) / (end - start), 0, 1)
  return progress * progress * (3 - 2 * progress)
}

function getCounterScale(scale: number) {
  return 1 / Math.pow(scale, 0.88)
}

function getType(type: string) {
  return TYPES.find((item) => item.value === type) || TYPES[0]
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function normalizeTargetUrl(targetUrl?: string | null) {
  const match = targetUrl?.match(/^\/attractions\/([^/?#]+)/)
  if (!match) return targetUrl || "/carte"

  return `/attractions/${encodeURIComponent(
    slugify(decodeURIComponent(match[1]))
  )}`
}

function getPointLink(point: any) {
  if (point.type === "attraction" && point.attraction?.slug) {
    return `/attractions/${encodeURIComponent(slugify(point.attraction.slug))}`
  }

  return normalizeTargetUrl(point.target_url)
}

function getPointName(point: any) {
  return point.type === "attraction"
    ? point.attraction?.name || point.name
    : point.name
}

function getPointImage(point: any) {
  return point.type === "attraction"
    ? point.attraction?.image_url || point.image_url
    : point.image_url
}

function getPointDescription(point: any) {
  return point.type === "attraction"
    ? point.attraction?.short_description || point.short_description
    : point.short_description
}

function getPointColor(type: string, colors: Record<string, string>) {
  return colors[type] || "#111827"
}

function getPointIcon(
  type: string,
  icons: Record<string, string>,
  attractionIconUrl: string
) {
  if (type === "attraction") return icons.attraction || attractionIconUrl
  return icons[type] || ""
}

function MarkerIcon({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      className="h-6 w-6 object-contain"
      draggable={false}
    />
  )
}

function getZoneClusters(points: any[]) {
  const groups: Record<string, any[]> = {}

  points.forEach((point) => {
    const key = point.area_id || "no-area"

    if (!groups[key]) groups[key] = []
    groups[key].push(point)
  })

  const clusters = Object.entries(groups).map(([areaId, items]) => {
    const avgX =
      items.reduce((sum, point) => sum + Number(point.x), 0) / items.length
    const avgY =
      items.reduce((sum, point) => sum + Number(point.y), 0) / items.length

    return {
      areaId,
      area: items[0]?.area,
      count: items.length,
      x: avgX,
      y: avgY,
      displayX: avgX,
      displayY: avgY,
    }
  })

  return spreadCloseClusters(clusters)
}

function spreadCloseClusters(clusters: any[]) {
  const placed: any[] = []
  const minDistance = 8
  const offsets = [
    [0, 0],
    [-7, -5],
    [7, -5],
    [-8, 5],
    [8, 5],
    [0, -9],
    [0, 9],
    [-12, 0],
    [12, 0],
  ]

  return clusters
    .sort((a, b) => b.count - a.count)
    .map((cluster) => {
      const closeCount = placed.filter((placedCluster) => {
        const dx = placedCluster.x - cluster.x
        const dy = placedCluster.y - cluster.y
        return Math.sqrt(dx * dx + dy * dy) < minDistance
      }).length
      const [offsetX, offsetY] = offsets[closeCount % offsets.length]
      const nextCluster = {
        ...cluster,
        displayX: Math.min(94, Math.max(6, cluster.x + offsetX)),
        displayY: Math.min(94, Math.max(8, cluster.y + offsetY)),
      }

      placed.push(nextCluster)
      return nextCluster
    })
}

export default function InteractiveMap({
  points,
  opening,
  mapSrc = "/map.png",
  initialFilter = "all",
}: {
  points: any[]
  opening: any
  mapSrc?: string
  initialFilter?: "all" | "restaurant"
}) {
  const appearance = useAppearance()
  const [filter, setFilter] = useState<string>(initialFilter)
  const [selectedPoint, setSelectedPoint] = useState<any | null>(null)
  const [scale, setScale] = useState(1.2)

  const filteredPoints = useMemo(() => {
    return filter === "all"
      ? points
      : points.filter((point) => point.type === filter)
  }, [filter, points])

  const clusters = useMemo(
    () => getZoneClusters(filteredPoints),
    [filteredPoints]
  )

  const zoomProgress = smoothStep(scale, CLUSTER_FADE_START, CLUSTER_FADE_END)
  const clusterOpacity = filter === "all" ? 1 - zoomProgress : 0
  const pointOpacity = filter === "all" ? zoomProgress : 1
  const showClusters = clusterOpacity > 0.04
  const showPoints = pointOpacity > 0.04
  const clusterPointerEvents = clusterOpacity > 0.55 ? "auto" : "none"
  const pointPointerEvents =
    filter !== "all" || pointOpacity > 0.35 ? "auto" : "none"
  const counterScale = getCounterScale(scale)
  const selectedPointOpening = selectedPoint
    ? getEffectiveOpeningDisplay(selectedPoint, opening)
    : null

  return (
    <div className="relative h-full min-h-0 overflow-hidden bg-[#a3a463]">
      <div className="absolute left-0 right-0 top-0 z-30 border-b border-white/50 bg-white/90 px-3 py-3 shadow-sm backdrop-blur">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TYPES.map((type) => {
            const active = filter === type.value

            return (
              <button
                key={type.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFilter(type.value)
                  setSelectedPoint(null)
                }}
                className={`min-h-9 whitespace-nowrap rounded-full border px-3 text-sm font-black transition active:scale-95 ${
                  active
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {type.label}
              </button>
            )
          })}
        </div>
      </div>

      <TransformWrapper
        initialScale={1.2}
        minScale={1}
        maxScale={7}
        centerOnInit
        limitToBounds
        wheel={{ step: 0.12 }}
        pinch={{ step: 4 }}
        doubleClick={{ disabled: true }}
        panning={{ velocityDisabled: false }}
        onTransform={(_, state) => {
          setScale((current) =>
            Math.abs(current - state.scale) < 0.01 ? current : state.scale
          )
        }}
      >
        {({ zoomIn, zoomOut, resetTransform, zoomToElement }: any) => (
          <>
            <div className="absolute bottom-28 right-3 z-30 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => zoomIn(0.55)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl font-black text-slate-950 shadow-lg active:scale-95"
                aria-label="Zoomer"
              >
                +
              </button>

              <button
                type="button"
                onClick={() => zoomOut(0.55)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl font-black text-slate-950 shadow-lg active:scale-95"
                aria-label="Dezoomer"
              >
                -
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedPoint(null)
                  setScale(1.2)
                  resetTransform()
                }}
                className="rounded-full bg-white px-3 py-2 text-xs font-black text-slate-950 shadow-lg active:scale-95"
              >
                Recentrer
              </button>
            </div>

            <TransformComponent
              wrapperClass="!h-full !w-full !bg-[#a3a463]"
              contentClass="!w-auto !h-auto !bg-[#a3a463]"
            >
              <div
                className="relative mt-16 w-[1100px] max-w-none touch-none"
                onClick={() => setSelectedPoint(null)}
              >
                <img
                  src={mapSrc}
                  alt="Plan du parc"
                  className="block w-full select-none"
                  draggable={false}
                />

                {showClusters &&
                  clusters.map((cluster) => {
                      const areaName = cluster.area?.name || "Autres"
                      const areaColor = cluster.area?.color || "#111827"
                      const clusterId = `cluster-${cluster.areaId}`

                      return (
                        <button
                          id={clusterId}
                          key={cluster.areaId}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedPoint(null)

                            if (zoomToElement) {
                              zoomToElement(clusterId, 2.9, 420)
                              setScale(2.9)
                            }
                          }}
                          className="absolute"
                          tabIndex={clusterPointerEvents === "none" ? -1 : 0}
                          style={{
                            left: `${cluster.displayX}%`,
                            top: `${cluster.displayY}%`,
                            opacity: clusterOpacity,
                            pointerEvents: clusterPointerEvents,
                            transform: `translate(-50%, -50%) scale(${counterScale})`,
                            transformOrigin: "center",
                            transition:
                              "opacity 180ms ease, transform 180ms ease",
                          }}
                          title={areaName}
                        >
                          <span
                            className="flex min-h-11 max-w-36 items-center gap-2 rounded-2xl border-2 border-white px-3 py-2 text-left text-xs font-black leading-tight text-white shadow-xl"
                            style={{ backgroundColor: areaColor }}
                          >
                            <span className="min-w-0 truncate">
                              {areaName}
                            </span>
                            <span className="shrink-0 rounded-full bg-white/25 px-2 py-0.5">
                              {cluster.count}
                            </span>
                          </span>
                        </button>
                      )
                    })}

                {showPoints &&
                  filteredPoints.map((point) => {
                      const selected = selectedPoint?.id === point.id
                      const type = getType(point.type)
                      const pointColor = getPointColor(
                        point.type,
                        appearance.map.pointColors
                      )
                      const pointIcon = getPointIcon(
                        point.type,
                        appearance.map.pointIcons,
                        appearance.map.attractionIconUrl
                      )

                      return (
                        <button
                          key={point.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedPoint(point)
                          }}
                          className="absolute"
                          tabIndex={pointPointerEvents === "none" ? -1 : 0}
                          style={{
                            left: `${point.x}%`,
                            top: `${point.y}%`,
                            opacity: pointOpacity,
                            pointerEvents: pointPointerEvents,
                            transform: `translate(-50%, -50%) scale(${counterScale})`,
                            transformOrigin: "center",
                            transition:
                              "opacity 160ms ease, transform 160ms ease",
                          }}
                          aria-label={getPointName(point)}
                        >
                          <span
                            className={`flex h-9 min-w-9 items-center justify-center rounded-full border-2 border-white px-2 text-[9px] font-black text-white shadow-lg transition ${
                              selected ? "ring-4 ring-white" : ""
                            }`}
                            style={{
                              backgroundColor:
                                point.type === "attraction" && pointIcon
                                  ? "#ffffff"
                                  : pointColor,
                              borderColor:
                                point.type === "attraction"
                                  ? point.area?.color || pointColor
                                  : "#ffffff",
                            }}
                          >
                            {pointIcon ? (
                              <MarkerIcon src={pointIcon} />
                            ) : (
                              type.shortLabel
                            )}
                          </span>
                        </button>
                      )
                    })}
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>

      {selectedPoint && (
        <div className="absolute bottom-3 left-3 right-3 z-40">
          <button
            type="button"
            onClick={() => setSelectedPoint(null)}
            className="absolute -top-3 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950 text-lg font-black leading-none text-white shadow-lg active:scale-95"
            aria-label="Fermer la fiche"
          >
            x
          </button>

          <Link
            href={getPointLink(selectedPoint)}
            className="block rounded-2xl border border-slate-100 bg-white p-3 shadow-2xl active:scale-[0.99]"
          >
            <div className="flex gap-3">
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-slate-100">
                {getPointImage(selectedPoint) ? (
                  <img
                    src={getPointImage(selectedPoint)}
                    alt={getPointName(selectedPoint)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (() => {
                    const selectedPointColor = getPointColor(
                      selectedPoint.type,
                      appearance.map.pointColors
                    )
                    const selectedPointIcon = getPointIcon(
                      selectedPoint.type,
                      appearance.map.pointIcons,
                      appearance.map.attractionIconUrl
                    )

                    return (
                  <div
                    className="flex h-full w-full items-center justify-center text-xs font-black uppercase text-white"
                    style={{
                      backgroundColor:
                        selectedPoint.type === "attraction" && selectedPointIcon
                          ? "#ffffff"
                          : selectedPointColor,
                      color:
                        selectedPoint.type === "attraction" && selectedPointIcon
                          ? selectedPointColor
                          : "#ffffff",
                    }}
                  >
                    {selectedPointIcon ? (
                      <MarkerIcon src={selectedPointIcon} />
                    ) : (
                      getType(selectedPoint.type).shortLabel
                    )}
                  </div>
                    )
                  })()
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-black uppercase text-slate-400">
                  {getType(selectedPoint.type).label}
                </p>

                <h2 className="mt-1 truncate text-lg font-black text-slate-950">
                  {getPointName(selectedPoint)}
                </h2>

                {selectedPoint.area?.name && (
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    {selectedPoint.area.name}
                  </p>
                )}

                {selectedPointOpening && (
                  <div className="mt-1 rounded-xl bg-emerald-50 px-2 py-1">
                    <p className="text-[10px] font-black uppercase text-emerald-600">
                      {selectedPointOpening.sourceLabel}
                    </p>
                    <p className="text-xs font-black text-emerald-800">
                      {selectedPointOpening.label}
                    </p>
                  </div>
                )}

                {getPointDescription(selectedPoint) && (
                  <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-600">
                    {getPointDescription(selectedPoint)}
                  </p>
                )}

                <p className="mt-2 text-xs font-black text-slate-400">
                  Toucher pour ouvrir
                </p>
              </div>
            </div>
          </Link>
        </div>
      )}
    </div>
  )
}
