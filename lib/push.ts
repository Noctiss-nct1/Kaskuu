import "server-only";
import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface PushPayload {
  title: string;
  body: string;
  /** Alamat di dalam aplikasi yang dibuka saat notifikasi diketuk. */
  url?: string;
  /** Notifikasi dengan tag yang sama saling menggantikan. */
  tag?: string;
}

export interface PushResult {
  sent: number;
  removed: number;
  failed: number;
  /** Kode dan keterangan singkat dari layanan push untuk kegagalan terakhir (untuk diagnosa). */
  lastError?: string;
}

/** Kunci VAPID sudah diisi? (NEXT_PUBLIC_VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY) */
export function pushConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

/** Salinan nilai dari dashboard sering membawa tanda kutip, spasi, atau "=" di ujung; semuanya dibuang. */
const cleanKey = (v: string | undefined) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim().replace(/=+$/, "");

let ready = false;
function setup() {
  if (ready) return;
  const subject = (process.env.VAPID_SUBJECT ?? "").trim().replace(/^["']|["']$/g, "");
  const valid = /^(https:\/\/|mailto:)/.test(subject) ? subject : "https://kaskuu-app.vercel.app";
  webpush.setVapidDetails(valid, cleanKey(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY), cleanKey(process.env.VAPID_PRIVATE_KEY));
  ready = true;
}

/**
 * Kirim satu notifikasi ke semua perangkat milik satu pengguna. Perangkat yang sudah tidak berlaku
 * (browser dihapus / izin dicabut → 404/410) otomatis dibuang dari database.
 * `admin` = klien service role (melewati RLS), jadi pemanggil wajib memastikan userId benar.
 */
export async function sendToUser(admin: SupabaseClient, userId: string, payload: PushPayload): Promise<PushResult> {
  const result: PushResult = { sent: 0, removed: 0, failed: 0 };
  if (!pushConfigured()) return result;
  setup();

  const { data, error } = await admin
    .from("push_subscriptions")
    .select("id,endpoint,p256dh,auth")
    .eq("user_id", userId);
  if (error || !data) return result;

  const body = JSON.stringify(payload);
  await Promise.all(
    data.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 60 * 60 * 12 });
        result.sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await admin.from("push_subscriptions").delete().eq("id", s.id);
          result.removed++;
        } else {
          result.failed++;
          const err = e as { statusCode?: number; body?: string; message?: string };
          result.lastError = `kode ${err.statusCode ?? "?"}: ${String(err.body || err.message || "").replace(/\s+/g, " ").slice(0, 160)}`;
        }
      }
    }),
  );
  return result;
}
