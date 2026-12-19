import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fmtTime, dayKey, startOfLocalDay } from "@/lib/format";

// Ekspor CSV transaksi tercatat untuk rentang tanggal (F10). Memakai sesi login + RLS.

const csvCell = (v: string | number | null | undefined) => {
  let s = v == null ? "" : String(v);
  // Cegah injeksi rumus saat dibuka di Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const isDay = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Belum masuk" }, { status: 401 });

  const sp = request.nextUrl.searchParams;
  const from = sp.get("dari");
  const to = sp.get("sampai");

  let q = supabase
    .from("transactions")
    .select("*,accounts(name),categories(name)")
    .eq("status", "tercatat")
    .order("occurred_at", { ascending: true })
    .limit(50_000);
  if (isDay(from)) q = q.gte("occurred_at", startOfLocalDay(from).toISOString());
  if (isDay(to)) q = q.lt("occurred_at", new Date(startOfLocalDay(to).getTime() + 86_400_000).toISOString());

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const head = ["Tanggal", "Waktu", "Tipe", "Jumlah", "Akun", "Kategori", "Merchant", "Catatan", "Sumber", "Jenis"];
  const rows = (data ?? []).map((t) => {
    const acc = t.accounts as unknown as { name: string } | null;
    const cat = t.categories as unknown as { name: string } | null;
    return [
      dayKey(t.occurred_at), fmtTime(t.occurred_at), t.type === "masuk" ? "Masuk" : "Keluar",
      t.amount, acc?.name, cat?.name, t.merchant, t.note, t.source,
      t.kind === "transfer" ? "Transfer" : t.kind === "setoran" ? "Setoran dana cicilan" : t.kind === "tabungan" ? "Tabungan" : "Biasa",
    ].map(csvCell).join(",");
  });

  const csv = "﻿" + [head.join(","), ...rows].join("\r\n");
  const name = `kaskuu-${isDay(from) ? from : "awal"}_${isDay(to) ? to : "kini"}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
