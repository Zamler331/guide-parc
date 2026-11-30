"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import InteractiveMap from "./InteractiveMap"
import { useOfflineData } from "@/hooks/useOfflineData"
import { readFromCache } from "@/lib/offline-cache"
import { readImageOffline } from "@/lib/offline-map-image"
import { RESTAURANT_MAP_HASH } from "@/lib/appearance-defaults"

function subscribeToMapHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

function getMapFilter() {
  return window.location.hash === RESTAURANT_MAP_HASH ? "restaurant" : "all"
}

function getDefaultFilter() {
  return "all" as const
}

export default function OfflineMap({
  points,
  opening,
}: {
  points: any[]
  opening: any
}) {
  const data = useOfflineData("map_points", points)
  const [todayOpening, setTodayOpening] = useState(opening)
  const [mapSrc, setMapSrc] = useState("/map.png")
  const initialFilter = useSyncExternalStore(subscribeToMapHash, getMapFilter, getDefaultFilter)

  useEffect(() => {
    async function loadCachedMap() {
      const cached = await readImageOffline("offline_map_image", "/map.png")
      if (cached) setMapSrc(cached)
    }

    if (!navigator.onLine) {
      loadCachedMap()
    }
  }, [])

  useEffect(() => {
    const cachedOpening = readFromCache("today_opening")

    if ((!navigator.onLine || !opening) && cachedOpening) {
      setTodayOpening(cachedOpening)
      return
    }

    setTodayOpening(opening)
  }, [opening])

  return (
    <InteractiveMap
      key={initialFilter}
      initialFilter={initialFilter}
      points={data}
      opening={todayOpening}
      mapSrc={mapSrc}
    />
  )
}
