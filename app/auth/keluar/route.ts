import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Keluarkan sesi (dipakai bila akun yang masuk bukan pemilik).
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const error = request.nextUrl.searchParams.get("error");
  return NextResponse.redirect(new URL(error ? `/login?error=${encodeURIComponent(error)}` : "/login", request.nextUrl.origin));
}
