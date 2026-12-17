import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

// Halaman yang boleh dibuka tanpa login. Endpoint penerima email punya token rahasia sendiri; /api/cron memeriksa CRON_SECRET.
const PUBLIC = ["/preview", "/login", "/auth", "/privasi", "/setup", "/api/ingest", "/api/cron", "/manifest.webmanifest", "/sw.js"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Belum dikonfigurasi → tampilkan panduan, bukan error 500.
  if (!url || !key) {
    if (pathname === "/setup") return NextResponse.next();
    return NextResponse.rewrite(new URL("/setup", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
    cookieOptions: { maxAge: SESSION_MAX_AGE },
  });

  // Menyegarkan token sesi sekaligus memeriksa login. getClaims() memverifikasi tanda tangan token secara lokal
  // (tanpa perjalanan ke server Supabase), jadi jauh lebih cepat daripada getUser() di setiap pindah halaman.
  const { data: auth } = await supabase.auth.getClaims();
  const user = auth?.claims?.sub ? auth.claims : null;

  // File verifikasi kepemilikan situs Google Search Console (googleXXXXXXXXXXXXXXXX.html) harus terbuka tanpa login.
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/")) || /^\/google[0-9a-f]{16}\.html$/.test(pathname);

  if (!user && !isPublic) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    // Pertahankan tujuan (mis. /share?text=... dari fitur Bagikan di ponsel).
    login.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(login);
  }

  if (user && pathname === "/login") {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    return NextResponse.redirect(home);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|.*\\.(?:png|svg|jpg|ico|webp)$).*)"],
};
