export type LoginPortal = "training" | "sales"

export function canLoginToPortal(role: string, portal: LoginPortal) {
  return portal === "training"
    ? ["admin", "coach", "student"].includes(role)
    : ["admin", "employee", "user"].includes(role)
}

export function isTrainingPath(path: string) {
  return /^\/(?:coach|student|admin\/training)(?:[/?#]|$)/.test(path)
}

function safeLocalPath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null
  try {
    const url = new URL(value, "https://badmintonhub.local")
    const path = decodeURIComponent(url.pathname)
    if (url.origin !== "https://badmintonhub.local" || path.startsWith("//") || path.includes("\\")) return null
    return path + url.search + url.hash
  } catch {
    return null
  }
}

export function getLoginDestination(
  user: {
    role: string
    warehouse?: string
    branchId?: number | null
    warehouseId?: number | null
    permissions?: { staffType?: string } | null
  },
  portal: LoginPortal,
  redirect: string | null,
) {
  const path = safeLocalPath(redirect)
  const isManager = user.role === "employee" && user.permissions?.staffType === "manager"
  if (user.role === "admin" || isManager) {
    if (path && isTrainingPath(path) === (portal === "training") && !/^\/(?:login|register)(?:[/?#]|$)/.test(path)) return path
    return portal === "training" ? "/admin/training/classes" : "/admin"
  }
  if (user.role === "coach") return "/coach"
  if (user.role === "student") return "/student"
  if (user.role === "employee") {
    return "/employee/bookings"
  }
  if (path && !/^\/(?:admin|employee|hub|coach|student|login|register)(?:\/|\?|#|$)/.test(path)) return path
  return "/"
}
