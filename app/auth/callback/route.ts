import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

// Tujuan balik dari login Google (OAuth, PKCE) dan dari tautan konfirmasi email pendaftaran.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  const viaEmail = searchParams.get("via") === "email";
  const fail = (key: string) => NextResponse.redirect(new URL(`/login?error=${key}`, origin));

  // Supabase menaruh galat tautan (mis. kedaluwarsa) di query.
  if (searchParams.get("error_code") === "otp_expired") return fail("kedaluwarsa");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
    // Tautan email dibuka di perangkat/browser lain: email SUDAH terkonfirmasi, tinggal masuk dengan PIN.
    if (viaEmail) return fail("terkonfirmasi");
  }
  return fail("gagal");
}
