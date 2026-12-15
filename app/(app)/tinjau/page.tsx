import Link from "next/link";
import { EmptyState } from "@/components/txn-ui";
import { SubmitButton } from "@/components/action-form";
import { ReviewCard, type ReviewItem } from "@/components/review-card";
import { deleteRawMessage } from "@/lib/actions";
import { decryptText } from "@/lib/crypto";
import { getAccounts, getCategories, getSession, one } from "@/lib/data";
import { fmtDateTime, timeAgo } from "@/lib/format";
import type { RawMessage } from "@/lib/types";

export const metadata = { title: "Perlu ditinjau" };

export default async function Tinjau({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const tab = one((await searchParams).tab) === "tidak-terbaca" ? "tidak-terbaca" : "tinjau";
  const { supabase } = await getSession();
  const [accounts, categories] = await Promise.all([getAccounts(), getCategories()]);

  const [{ data: pend }, { data: unread }] = await Promise.all([
    supabase
      .from("transactions")
      .select("id,type,amount,merchant,note,occurred_at,account_id,category_id,confidence,source,source_last4,bank_key,raw_messages(sender,body_enc)")
      .eq("status", "perlu_ditinjau")
      .order("occurred_at", { ascending: false })
      .limit(100),
    supabase
      .from("raw_messages")
      .select("id,channel,sender,subject,received_at,body_enc,parse_result")
      .eq("parse_status", "unread")
      .order("received_at", { ascending: false })
      .limit(50),
  ]);

  const items: ReviewItem[] = (pend ?? []).map((r) => {
    const raw = r.raw_messages as unknown as { sender: string | null; body_enc: string | null } | null;
    const { raw_messages: _drop, ...rest } = r;
    void _drop;
    return { ...rest, sender: raw?.sender ?? null, rawText: decryptText(raw?.body_enc) } as ReviewItem;
  });
  const unreadList = (unread ?? []) as Pick<RawMessage, "id" | "channel" | "sender" | "subject" | "received_at" | "body_enc" | "parse_result">[];

  const tabLink = (id: string, label: string, n: number) => (
    <Link
      href={id === "tinjau" ? "/tinjau" : `/tinjau?tab=${id}`}
      aria-current={tab === id ? "page" : undefined}
      className={`chip ${tab === id ? "chip-active" : ""}`}
    >
      {label} <span className="font-bold">{n}</span>
    </Link>
  );

  return (
    <div className="stagger space-y-4">
      <header>
        <h1 className="text-xl font-bold">Tinjau</h1>
        <p className="text-sm text-slate-600">Transaksi otomatis yang belum pasti, dan pesan yang tidak terbaca.</p>
      </header>

      <nav aria-label="Antrean" className="flex gap-2">
        {tabLink("tinjau", "Perlu ditinjau", items.length)}
        {tabLink("tidak-terbaca", "Tidak terbaca", unreadList.length)}
      </nav>

      {tab === "tinjau" ? (
        items.length === 0 ? (
          <EmptyState title="Semua sudah beres 🎉">
            Tidak ada transaksi yang menunggu. Transaksi otomatis dari email BCA/Mandiri tercatat sendiri; yang kurang pasti akan muncul di sini.{" "}
            <Link href="/sumber" className="font-medium text-blue-600">Atur sumber otomatis</Link>
          </EmptyState>
        ) : (
          <>
            <p className="text-xs text-slate-600">Di ponsel: geser kartu ke kanan untuk menyetujui, ke kiri untuk mengabaikan.</p>
            <ul className="space-y-3">
              {items.map((it) => <ReviewCard key={it.id} item={it} accounts={accounts} categories={categories} />)}
            </ul>
          </>
        )
      ) : unreadList.length === 0 ? (
        <EmptyState title="Tidak ada pesan yang gagal dibaca">
          Email dari bank yang formatnya tidak dikenali akan muncul di sini.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {unreadList.map((m) => (
            <li key={m.id} className="card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{m.subject || m.sender || "Pesan tanpa judul"}</p>
                  <p className="text-xs text-slate-600">
                    {m.sender ?? "Teks dibagikan"} · {timeAgo(m.received_at)} ({fmtDateTime(m.received_at)})
                  </p>
                </div>
              </div>
              <p className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {m.parse_result?.reason ?? "Format belum dikenali"}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer select-none text-xs font-medium text-blue-800">Lihat teks</summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 text-xs text-slate-800">
                  {decryptText(m.body_enc) ?? "(kosong)"}
                </pre>
              </details>
              <form action={deleteRawMessage} className="mt-3 flex items-center justify-between gap-2">
                <input type="hidden" name="id" value={m.id} />
                <span className="text-xs text-slate-600">Catat manual lewat tombol +, lalu hapus pesan ini.</span>
                <SubmitButton className="btn-ghost btn-sm" pendingText="…">Hapus</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
