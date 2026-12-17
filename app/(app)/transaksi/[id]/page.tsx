import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { EditTxn } from "@/components/edit-txn";
import { SubmitButton } from "@/components/action-form";
import { deleteTransaction } from "@/lib/actions";
import { decryptText } from "@/lib/crypto";
import { getAccounts, getCategories, getSession } from "@/lib/data";
import { fmtDateTime, rupiah } from "@/lib/format";
import { SOURCE_LABEL, type RawMessage, type Transaction } from "@/lib/types";

export const metadata = { title: "Ubah transaksi" };

export default async function UbahTransaksi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getSession();
  const [accounts, categories, { data }] = await Promise.all([
    getAccounts(),
    getCategories(),
    supabase.from("transactions").select("*").eq("id", id).maybeSingle(),
  ]);
  if (!data) notFound();
  const t = data as Transaction;

  // Transfer antar dompet: dua baris berpasangan; tidak bisa diubah, hanya dihapus (keduanya sekaligus).
  if (t.kind === "transfer") {
    const { data: legs } = t.transfer_id
      ? await supabase.from("transactions").select("type,accounts(name)").eq("transfer_id", t.transfer_id)
      : { data: null };
    const nameOf = (type: "masuk" | "keluar") =>
      ((legs ?? []) as unknown as { type: string; accounts: { name: string } | null }[]).find((l) => l.type === type)?.accounts?.name ?? "—";
    return (
      <div className="max-w-md space-y-4">
        <Link href="/transaksi" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-blue-600">
          <Icon name="chevron" className="size-4 rotate-180" /> Transaksi
        </Link>
        <h1 className="text-xl font-bold">Transfer antar dompet</h1>
        <section className="card" aria-label="Rincian transfer">
          <p className="text-3xl font-bold tabular-nums">{rupiah(Number(t.amount))}</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-600">Dari</dt><dd className="font-medium">{nameOf("keluar")}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-600">Ke</dt><dd className="font-medium">{nameOf("masuk")}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-600">Waktu</dt><dd className="font-medium">{fmtDateTime(t.occurred_at)}</dd></div>
            {t.note && <div className="flex justify-between gap-3"><dt className="text-slate-600">Catatan</dt><dd className="text-right font-medium">{t.note}</dd></div>}
          </dl>
          <p className="mt-3 text-xs text-slate-600">
            Transfer hanya memindahkan saldo dan tidak dihitung sebagai pemasukan atau pengeluaran. Untuk mengubahnya, hapus lalu buat transfer baru.
          </p>
        </section>
        <form action={deleteTransaction} className="card">
          <input type="hidden" name="id" value={t.id} />
          <SubmitButton className="btn-danger w-full" pendingText="Menghapus…">
            <Icon name="trash" className="size-4" /> Hapus transfer
          </SubmitButton>
          <p className="mt-2 text-center text-xs text-slate-600">Kedua sisi transfer dihapus dan saldo dihitung ulang.</p>
        </form>
      </div>
    );
  }

  // Jejak sumber (A6): tampilkan teks asli untuk transaksi otomatis.
  let raw: Pick<RawMessage, "sender" | "subject" | "received_at" | "channel"> | null = null;
  let rawText: string | null = null;
  if (t.raw_message_id) {
    const { data: r } = await supabase
      .from("raw_messages").select("sender,subject,received_at,channel,body_enc").eq("id", t.raw_message_id).maybeSingle();
    if (r) {
      raw = r;
      rawText = decryptText(r.body_enc);
    }
  }

  const auto = t.source !== "manual";

  return (
    <div className="max-w-md space-y-4 lg:max-w-6xl">
      <header className="flex items-center justify-between">
        <Link href="/transaksi" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-blue-600">
          <Icon name="chevron" className="size-4 rotate-180" /> Transaksi
        </Link>
        <span className="text-xs text-slate-600 lg:hidden">
          Sumber: <strong>{SOURCE_LABEL[t.source]}</strong>
          {t.status === "perlu_ditinjau" && " · menunggu persetujuan"}
        </span>
      </header>

      <h1 className="text-xl font-bold">{t.status === "perlu_ditinjau" ? "Tinjau & setujui" : "Ubah transaksi"}</h1>

      <div className="stagger grid items-start gap-4 lg:grid-cols-2">
        <div className="card">
          <EditTxn
            accounts={accounts}
            categories={categories}
            initial={{
              id: t.id, type: t.type, amount: Number(t.amount), account_id: t.account_id, category_id: t.category_id,
              occurred_at: t.occurred_at, merchant: t.merchant, note: t.note,
            }}
          />
        </div>

        <div className="space-y-4">
          <section className="card hidden lg:block" aria-label="Rincian transaksi">
            <h2 className="mb-3 text-sm font-semibold">Rincian</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-600">Sumber</dt>
                <dd className="font-medium">{SOURCE_LABEL[t.source]}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-600">Status</dt>
                <dd className={`font-medium ${t.status === "perlu_ditinjau" ? "text-amber-800" : ""}`}>
                  {t.status === "perlu_ditinjau" ? "Menunggu persetujuan" : t.status === "diabaikan" ? "Diabaikan" : "Tercatat"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-600">Dibuat</dt>
                <dd className="font-medium">{t.created_at ? fmtDateTime(t.created_at) : "—"}</dd>
              </div>
            </dl>
          </section>

          {raw && (
            <details className="card" open={auto}>
              <summary className="cursor-pointer select-none text-sm font-semibold">Teks asli dari {raw.sender ?? "pesan yang dibagikan"}</summary>
              <p className="mt-2 text-xs text-slate-600">
                Diterima {fmtDateTime(raw.received_at)}
                {raw.subject ? ` · ${raw.subject}` : ""}. OTP, tautan, dan nomor panjang sudah disamarkan.
              </p>
              <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs text-slate-800">
                {rawText ?? "(Teks asli sudah dihapus atau tidak bisa dibuka.)"}
              </pre>
            </details>
          )}

          <form action={deleteTransaction} className="card">
            <input type="hidden" name="id" value={t.id} />
            <SubmitButton className="btn-danger w-full" pendingText="Menghapus…">
              <Icon name="trash" className="size-4" /> Hapus transaksi
            </SubmitButton>
            <p className="mt-2 text-center text-xs text-slate-600">Saldo akun dihitung ulang otomatis.</p>
          </form>
        </div>
      </div>
    </div>
  );
}
