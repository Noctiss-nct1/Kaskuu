import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { categoryPrompt, normalizeReceipt, RECEIPT_SCHEMA, RECEIPT_SYSTEM, type CategoryRef } from "@/lib/receipt";
import { dayKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.RECEIPT_MODEL?.trim() || "claude-opus-5-5";
const MAX_BYTES = 4_000_000;
const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

// Pembatas sederhana per pengguna (per instans server) agar kunci API tidak mudah terkuras.
const hits = new Map<string, number[]>();
function allowed(userId: string): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 10) {
    hits.set(userId, recent);
    return false;
  }
  recent.push(now);
  hits.set(userId, recent);
  return true;
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return fail("Sesi berakhir. Masuk lagi lalu coba pindai.", 401);

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return fail("Fitur pindai struk belum diaktifkan (ANTHROPIC_API_KEY belum diisi di server).", 503);
  if (!allowed(userId)) return fail("Terlalu banyak pindai dalam waktu singkat. Coba lagi beberapa menit lagi.", 429);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Permintaan tidak valid.", 400);
  }
  const file = form.get("image");
  if (!(file instanceof File)) return fail("Foto struk tidak ditemukan.", 400);
  if (!TYPES.includes(file.type as (typeof TYPES)[number])) return fail("Format foto harus JPEG, PNG, atau WebP.", 415);
  if (file.size > MAX_BYTES) return fail("Foto terlalu besar. Coba foto ulang dengan jarak sedikit lebih jauh.", 413);

  let categories: CategoryRef[] = [];
  try {
    const parsed = JSON.parse(String(form.get("categories") ?? "[]"));
    if (Array.isArray(parsed)) {
      categories = parsed
        .filter((c): c is CategoryRef => !!c && typeof c.name === "string" && (c.type === "masuk" || c.type === "keluar"))
        .slice(0, 60);
    }
  } catch {
    /* daftar kategori opsional */
  }

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const today = dayKey(new Date());

  try {
    const client = new Anthropic({ apiKey });
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system: RECEIPT_SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema: RECEIPT_SCHEMA as unknown as Record<string, unknown> } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: file.type as (typeof TYPES)[number], data: base64 } },
            { type: "text", text: `Hari ini: ${today} (WITA).\nDaftar kategori milik pengguna:\n${categoryPrompt(categories)}\n\nBaca struk pada gambar.` },
          ],
        },
      ],
    });

    if (res.stop_reason === "refusal") return fail("Foto ini tidak bisa dibaca. Coba foto struk yang lain.", 422);
    if (res.stop_reason === "max_tokens") return fail("Pembacaan terpotong. Coba foto ulang yang lebih jelas.", 422);

    const block = res.content.find((b) => b.type === "text");
    let raw: unknown = null;
    try {
      raw = block && block.type === "text" ? JSON.parse(block.text) : null;
    } catch {
      raw = null;
    }
    const result = normalizeReceipt(raw, categories, today);
    if (!result.isReceipt) return fail("Struk tidak terbaca. Pastikan seluruh struk terlihat jelas dan cukup terang.", 422);
    return NextResponse.json({ result });
  } catch (e) {
    // Hanya status yang dicatat; isi foto dan teks struk tidak pernah ditulis ke log.
    console.error("scan-struk gagal", e instanceof Anthropic.APIError ? e.status : "tak dikenal");
    if (e instanceof Anthropic.AuthenticationError) return fail("Kunci API Anthropic di server tidak valid.", 502);
    if (e instanceof Anthropic.RateLimitError) return fail("Layanan pembaca struk sedang sibuk. Coba lagi sebentar lagi.", 503);
    return fail("Gagal membaca struk. Coba lagi.", 502);
  }
}
