import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { digestPayload } from "@/lib/notifications";
import { pushConfigured, sendToUser } from "@/lib/push";
import { notificationsForUser } from "@/lib/push-digest";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Dipanggil Vercel Cron tiap pagi (lihat vercel.json). Vercel otomatis menyertakan
 * "Authorization: Bearer <CRON_SECRET>"; tanpa itu permintaan ditolak.
 * Mengirim ringkasan pengingat ke setiap pengguna yang mengaktifkan notifikasi push.
 */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET belum diisi" }, { status: 503 });
  if (!authorized(req)) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  if (!pushConfigured()) return NextResponse.json({ error: "Kunci VAPID belum diisi" }, { status: 503 });

  const admin = createAdminClient();
  const { data, error } = await admin.from("push_subscriptions").select("user_id");
  if (error) return NextResponse.json({ error: "Tabel push_subscriptions belum ada" }, { status: 503 });

  const users = [...new Set((data ?? []).map((r) => r.user_id as string))];
  const summary = { users: users.length, notified: 0, skipped: 0, sent: 0, removed: 0, failed: 0 };
  for (const uid of users) {
    try {
      const payload = digestPayload(await notificationsForUser(admin, uid));
      if (!payload) {
        summary.skipped++;
        continue;
      }
      const r = await sendToUser(admin, uid, payload);
      summary.notified++;
      summary.sent += r.sent;
      summary.removed += r.removed;
      summary.failed += r.failed;
    } catch {
      summary.failed++;
    }
  }
  return NextResponse.json(summary);
}
