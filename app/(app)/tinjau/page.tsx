import Link from "next/link";
import { EmptyState } from "@/components/txn-ui";
import { SubmitButton } from "@/components/action-form";
import { ReviewCard, type ReviewItem } from "@/components/review-card";
import { deleteRawMessage } from "@/lib/actions";
import { decryptText } from "@/lib/crypto";
import { getAccounts, getCategories, getSession, one } from "@/lib/data";
import { fmtDateTime, timeAgo } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import type { RawMessage } from "@/lib/types";

export async function generateMetadata() {
  return { title: (await getT())("perlu ditinjau") };
}

export default async function Tinjau({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = await getT();
  const lang = await getLang();
  const nowMs = new Date().getTime();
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
        <h1 className="text-xl font-bold">{t("Tinjau")}</h1>
        <p className="text-sm text-slate-600">{t("Transaksi otomatis yang belum pasti, dan pesan yang tidak terbaca.")}</p>
      </header>

      <nav aria-label={t("Antrean")} className="flex gap-2">
        {tabLink("tinjau", t("Perlu ditinjau"), items.length)}
        {tabLink("tidak-terbaca", t("Tidak terbaca"), unreadList.length)}
      </nav>

      {tab === "tinjau" ? (
        items.length === 0 ? (
          <EmptyState title={t("Semua sudah beres 🎉")}>
            {t("Tidak ada transaksi yang menunggu. Transaksi otomatis dari email BCA/Mandiri tercatat sendiri; yang kurang pasti akan muncul di sini.")}{" "}
            <Link href="/sumber" className="font-medium text-blue-600">{t("Atur sumber otomatis")}</Link>
          </EmptyState>
        ) : (
          <>
            <p className="text-xs text-slate-600">{t("Di ponsel: geser kartu ke kanan untuk menyetujui, ke kiri untuk mengabaikan.")}</p>
            <ul className="space-y-3">
              {items.map((it) => <ReviewCard key={it.id} item={it} accounts={accounts} categories={categories} />)}
            </ul>
          </>
        )
      ) : unreadList.length === 0 ? (
        <EmptyState title={t("Tidak ada pesan yang gagal dibaca")}>
          {t("Email dari bank yang formatnya tidak dikenali akan muncul di sini.")}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {unreadList.map((m) => (
            <li key={m.id} className="card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{m.subject || m.sender || t("Pesan tanpa judul")}</p>
                  <p className="text-xs text-slate-600">
                    {m.sender ?? t("Teks dibagikan")} · {timeAgo(m.received_at, nowMs, lang)} ({fmtDateTime(m.received_at, lang)})
                  </p>
                </div>
              </div>
              <p className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {t(m.parse_result?.reason ?? "Format belum dikenali")}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer select-none text-xs font-medium text-blue-800">{t("Lihat teks")}</summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 text-xs text-slate-800">
                  {decryptText(m.body_enc) ?? t("(kosong)")}
                </pre>
              </details>
              <form action={deleteRawMessage} className="mt-3 flex items-center justify-between gap-2">
                <input type="hidden" name="id" value={m.id} />
                <span className="text-xs text-slate-600">{t("Catat manual lewat tombol +, lalu hapus pesan ini.")}</span>
                <SubmitButton className="btn-ghost btn-sm" pendingText="…">{t("Hapus")}</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
