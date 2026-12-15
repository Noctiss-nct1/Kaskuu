import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Klien service role: MELEWATI RLS. Hanya untuk endpoint penerima email/webhook
 * (yang tidak punya sesi login) dan penghapusan akun. Jangan pernah dikirim ke browser.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
