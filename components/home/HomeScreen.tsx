"use client"

import { useEffect, useMemo, useState, type MouseEvent } from "react"
import { useAppearance } from "@/components/appearance/AppearanceContext"
import OfflineTodayOpeningCard from "@/components/opening/OfflineTodayOpeningCard"
import InstallAppButton from "@/components/pwa/InstallAppButton"
import { HOME_BUTTONS } from "@/lib/appearance-defaults"
import { normalizeHomeBuilder } from "@/lib/home-builder"
import HomeLayout, { HomeShortcutFace } from "./HomeLayout"
import HomeBuilderCanvas from "./HomeBuilderCanvas"

export default function HomeScreen({ opening }: { opening: any }) {
  const { home } = useAppearance()
  const builder = useMemo(() => normalizeHomeBuilder(home.builder), [home.builder])
  const [offlineNotice, setOfflineNotice] = useState(false)

  useEffect(() => {
    if (!offlineNotice) return
    const timer = window.setTimeout(() => setOfflineNotice(false), 5000)
    return () => window.clearTimeout(timer)
  }, [offlineNotice])

  function openTicketing(event: MouseEvent<HTMLAnchorElement>) {
    if (navigator.onLine) return
    event.preventDefault()
    setOfflineNotice(true)
  }

  const hours = <OfflineTodayOpeningCard opening={opening} />
  const install = <InstallAppButton />
  const message = <div role="status">
    {offlineNotice && (
      <p className="mx-auto w-fit rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white shadow-lg">
        La billetterie nécessite une connexion Internet.
      </p>
    )}
  </div>

  return (
    <main className="h-full overflow-hidden">
      {builder ? <HomeBuilderCanvas builder={builder} hours={hours} install={install} message={message} onTicketing={openTicketing} /> : <HomeLayout
        home={home}
        status={hours}
        install={install}
        message={message}
        renderShortcut={(key) => {
          const isTicketing = key === "billetterie"
          return (
            <a
              key={key}
              href={HOME_BUTTONS[key].href}
              target={isTicketing ? "_blank" : undefined}
              rel={isTicketing ? "noopener noreferrer" : undefined}
              onClick={isTicketing ? openTicketing : undefined}
              className="transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
            >
              <HomeShortcutFace home={home} shortcut={key} />
            </a>
          )
        }}
      />}
    </main>
  )
}
