import { NextResponse, type NextRequest } from "next/server";

// Sadece cookie var mı diye bakar (hızlı yönlendirme). Asıl kontroller sunucu
// tarafında yapılır: oyuncu için requirePlayer(), yönetim için isAdmin().

const PLAYER_COOKIE = "oyuncu";
/** Kullanıcı adı girmeden açılabilen yollar. /admin kendi şifresiyle korunur. */
const PUBLIC_PATHS = ["/login", "/about", "/admin"];

function matches(pathname: string, paths: string[]) {
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasPlayer = Boolean(request.cookies.get(PLAYER_COOKIE)?.value);

  if (!hasPlayer && !matches(pathname, PUBLIC_PATHS)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    // Sorgu da korunur: /kelime-avi?src=S gibi bağlantılar girişten sonra aynı yere döner
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (hasPlayer && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp3)$).*)",
  ],
};
