import { NextRequest, NextResponse } from "next/server"

const EXPLOIT_PATH_RE =
  /(?:^\/\.env|^\/\.git|^\/wp-admin|^\/wp-login|^\/xmlrpc\.php|^\/phpmyadmin|^\/vendor\/phpunit|^\/cgi-bin|^\/actuator)/i

const ATTACK_UA_RE =
  /\b(?:sqlmap|nikto|masscan|zgrab|nuclei|acunetix|nessus|slowhttptest|siege|vegeta|hulk|goldeneye)\b/i

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const ua = req.headers.get("user-agent") || ""

  if (EXPLOIT_PATH_RE.test(pathname) || ATTACK_UA_RE.test(ua)) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    })
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)",
  ],
}
