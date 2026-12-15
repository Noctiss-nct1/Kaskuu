import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Sesi tetap aktif 30 hari (F1). */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

/** Klien Supabase atas nama pengguna yang login (tunduk pada RLS). */
export async function createClient() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // dipanggil dari Server Component: penyegaran sesi ditangani proxy.ts
        }
      },
    },
    cookieOptions: { maxAge: SESSION_MAX_AGE },
  });
}
