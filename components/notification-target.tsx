"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { NOTIFICATION_TARGET_EVENT } from "@/lib/notifications"

export function NotificationTarget() {
  const pathname = usePathname()

  useEffect(() => {
    let observer: MutationObserver | undefined
    let timeout: number | undefined
    let focused: HTMLElement | null = null

    function stopWaiting() {
      observer?.disconnect()
      window.clearTimeout(timeout)
    }

    function reveal(hash: string) {
      stopWaiting()
      focused?.removeAttribute("data-notification-focused")
      if (!hash.startsWith("#notification-")) return
      const id = hash.slice(1)
      const find = () => {
        const target = document.getElementById(id)
        if (!target) return false
        focused = target
        target.setAttribute("data-notification-focused", "")
        target.scrollIntoView({ block: "center" })
        stopWaiting()
        return true
      }
      if (find()) return
      observer = new MutationObserver(find)
      observer.observe(document.body, { childList: true, subtree: true })
      timeout = window.setTimeout(stopWaiting, 15000)
    }

    const onHashChange = () => reveal(window.location.hash)
    const onNotification = (event: Event) => reveal((event as CustomEvent<string>).detail)
    onHashChange()
    window.addEventListener("hashchange", onHashChange)
    window.addEventListener(NOTIFICATION_TARGET_EVENT, onNotification)
    return () => {
      stopWaiting()
      focused?.removeAttribute("data-notification-focused")
      window.removeEventListener("hashchange", onHashChange)
      window.removeEventListener(NOTIFICATION_TARGET_EVENT, onNotification)
    }
  }, [pathname])

  return null
}
