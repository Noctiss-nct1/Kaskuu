import { NextResponse, type NextRequest } from "next/server";
import { ingestMessage, type IngestInput } from "@/lib/ingest";
import { createAdminClient } from "@/lib/supabase/admin";

// Endpoint penerima pribadi. Dipakai oleh:
//  - Cloudflare Email Routing Worker (email forward)  → JSON {from, subject, text, html, received_at, auth_results}
//  - Shortcuts iOS / Tasker (notifikasi ponsel)       → teks polos, atau JSON {text}
// Keamanan: token rahasia di URL (144+ bit). Token salah = 404 tanpa petunjuk apa pun.

const MAX_BYTES = 1_000_000;

const s = (v: unknown, max = 200_000) => (typeof v === "string" ? v.slice(0, max) : null);

export async function POST(request: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!/^[a-f0-9]{32,128}$/i.test(token)) return notFound();

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return NextResponse.json({ error: "Isi terlalu besar" }, { status: 413 });

  const db = createAdminClient();
  const { data: profile } = await db.from("profiles").select("id").eq("ingest_token", token).maybeSingle();
  if (!profile) return notFound();

  const raw = (await request.text()).slice(0, MAX_BYTES);
  if (!raw.trim()) return NextResponse.json({ error: "Isi kosong" }, { status: 400 });

  let input: IngestInput;
  const isJson = (request.headers.get("content-type") ?? "").includes("json");
  if (isJson) {
    let j: Record<string, unknown>;
    try {
      j = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "JSON tidak valid" }, { status: 400 });
    }
    const hasEmailShape = typeof j.from === "string" || typeof j.html === "string" || typeof j.subject === "string";
    input = {
      channel: hasEmailShape ? "forward" : "webhook",
      from: s(j.from, 500),
      subject: s(j.subject, 500),
      text: s(j.text),
      html: s(j.html),
      receivedAt: s(j.received_at, 40),
      authResults: s(j.auth_results, 2000),
    };
  } else {
    input = { channel: "webhook", text: raw };
  }

  try {
    const out = await ingestMessage(db, profile.id, input);
    return NextResponse.json(out);
  } catch (e) {
    console.error("[ingest]", e);
    // 500 supaya Worker/Shortcut tahu perlu mencoba lagi; transaksi ganda dicegah kunci dedup.
    return NextResponse.json({ error: "Gagal memproses" }, { status: 500 });
  }
}

const notFound = () => NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
