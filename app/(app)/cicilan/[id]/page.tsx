import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { InstallmentForm } from "@/components/installment-form";
import { badgeSource, Progress, recentProviderKeys, StatusChip } from "@/components/installment-ui";
import { PayForm, type LinkableTxn } from "@/components/pay-form";
import { ProviderBadge } from "@/components/provider-badge";
import { deleteInstallment, deletePayment } from "@/lib/actions";
import { getAccounts, getInstallments, getSession } from "@/lib/data";
import { dayKey, fmtDate, fmtDateTime, rupiah } from "@/lib/format";
import { summarize } from "@/lib/installments";
import { PROVIDER_BY_KEY } from "@/lib/providers";

export const metadata = { title: "Rincian cicilan" };

export default async function RincianCicilan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getSession();
  const [data, accounts] = await Promise.all([getInstallments(), getAccounts()]);
  const inst = data.installments.find((i) => i.id === id);
  if (!inst) notFound();

  const today = dayKey(new Date());
  const payments = data.payments.filter((p) => p.installment_id === id);
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const s = summarize(inst, paid, today);
  const providerLabel = inst.provider_key
    ? PROVIDER_BY_KEY.get(inst.provider_key)?.label
    : data.providers.find((c) => c.id === inst.provider_id)?.name;

  // Pengeluaran terbaru yang bisa ditautkan sebagai pembayaran (belum dipakai pembayaran lain, bukan transfer).
  const used = new Set(data.payments.map((p) => p.transaction_id).filter(Boolean));
  const { data: recentTx } = await supabase
    .from("transactions")
    .select("id,amount,occurred_at,merchant,note,kind")
    .eq("type", "keluar").eq("status", "tercatat")
    .order("occurred_at", { ascending: false }).limit(40);
  const linkable: LinkableTxn[] = (recentTx ?? [])
    .filter((t) => !used.has(t.id) && t.kind !== "transfer")
    .map((t) => ({ id: t.id, amount: Number(t.amount), occurred_at: t.occurred_at, label: (t.merchant || t.note || "Pengeluaran").slice(0, 40) }));

  const suggested = s.next?.amount ?? 0;
  const defaultAccount = inst.account_id ?? accounts.find((a) => a.is_fund && !a.archived)?.id ?? "";

  return (
    <div className="space-y-4">
      <Link href="/cicilan" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-blue-600">
        <Icon name="chevron" className="size-4 rotate-180" /> Cicilan
      </Link>

      <header className="flex items-center gap-3">
        <ProviderBadge src={badgeSource(inst, data.providers)} size={52} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{inst.name}</h1>
          <p className="text-sm text-slate-600">
            {providerLabel ? `${providerLabel} · ` : ""}{inst.type === "bulanan" ? "Cicilan bulanan" : "Cicilan fleksibel"}
          </p>
        </div>
        <StatusChip status={s.status} />
      </header>

      <div className="stagger grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0 space-y-4">
          <section className="card space-y-3" aria-label="Ringkasan">
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div><p className="text-xs text-slate-600">Total</p><p className="font-semibold tabular-nums">{rupiah(s.total)}</p></div>
              <div><p className="text-xs text-slate-600">Dibayar</p><p className="font-semibold tabular-nums text-green-700">{rupiah(s.paid)}</p></div>
              <div><p className="text-xs text-slate-600">Sisa</p><p className="font-semibold tabular-nums">{rupiah(s.remaining)}</p></div>
            </div>
            <Progress value={s.progress} label="Progres pembayaran" />
            <p className="text-xs text-slate-600">
              {s.status === "lunas"
                ? "Cicilan ini sudah lunas."
                : s.next
                  ? `Berikutnya: ${rupiah(s.next.amount)}${s.next.due ? ` · jatuh tempo ${fmtDate(s.next.due)}` : " · kapan saja"}`
                  : null}
              {s.overdueCount > 0 && inst.type === "bulanan" ? ` · ${s.overdueCount} tagihan terlambat` : ""}
            </p>
            {inst.type === "fleksibel" && (inst.borrowed_on || inst.due_on) && (
              <p className="text-xs text-slate-600">
                {inst.borrowed_on ? `Mulai pinjam ${fmtDate(inst.borrowed_on)}` : ""}
                {inst.borrowed_on && inst.due_on ? " · " : ""}
                {inst.due_on ? `Jatuh tempo ${fmtDate(inst.due_on)}` : ""}
              </p>
            )}
            {inst.note && <p className="text-sm text-slate-700">{inst.note}</p>}
          </section>

          {s.bills && (
            <section className="card !p-0" aria-label="Jadwal tagihan">
              <h2 className="px-4 pt-4 text-sm font-semibold">Jadwal tagihan</h2>
              <div className="overflow-x-auto overscroll-x-contain p-2" tabIndex={0} role="region" aria-label="Jadwal tagihan (geser ke samping bila terpotong)">
                <table className="w-full min-w-max text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
                  <thead className="text-xs text-slate-600">
                    <tr className="border-b border-slate-200">
                      <th className="px-3 py-2 text-center font-medium">Ke</th>
                      <th className="px-3 py-2 font-medium">Jatuh tempo</th>
                      <th className="px-3 py-2 text-right font-medium">Tagihan</th>
                      <th className="px-3 py-2 text-right font-medium">Sisa</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {s.bills.map((b) => (
                      <tr key={b.n}>
                        <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">{b.n}</td>
                        <td className="px-3 py-2.5">{fmtDate(b.due)}</td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums">{rupiah(b.amount)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{rupiah(b.remaining)}</td>
                        <td className="px-3 py-2.5"><StatusChip status={b.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-4 pb-3 text-xs text-slate-600 sm:hidden">Geser tabel ke samping bila ada yang terpotong.</p>
            </section>
          )}

          <section className="card" aria-label="Riwayat pembayaran">
            <h2 className="mb-2 text-sm font-semibold">Riwayat pembayaran</h2>
            {payments.length === 0 ? (
              <p className="text-sm text-slate-600">Belum ada pembayaran.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold tabular-nums">{rupiah(p.amount)}</span>
                      <span className="block text-xs text-slate-600">
                        {fmtDateTime(p.paid_at)}
                        {p.transaction_id ? (p.txn_created ? " · dari dompet" : " · transaksi tertaut") : " · dicatat saja"}
                        {p.note ? ` · ${p.note}` : ""}
                      </span>
                    </span>
                    {p.transaction_id && <Link href={`/transaksi/${p.transaction_id}`} className="text-xs font-medium text-blue-600">Lihat transaksi</Link>}
                    <form action={deletePayment}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn-ghost btn-sm" aria-label={`Hapus pembayaran ${rupiah(p.amount)}`}><Icon name="trash" className="size-4" /></button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-slate-600">Menghapus pembayaran juga menghapus pengeluaran yang dibuat olehnya (saldo dihitung ulang). Transaksi yang hanya ditautkan tidak ikut terhapus.</p>
          </section>
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          {s.status !== "lunas" && (
            <section className="card" aria-label="Bayar cicilan">
              <h2 className="mb-3 text-sm font-semibold">Bayar cicilan</h2>
              <PayForm
                installmentId={inst.id} suggested={suggested} remaining={s.remaining}
                accounts={accounts} defaultAccountId={defaultAccount} linkable={linkable}
              />
            </section>
          )}

          <details className="card">
            <summary className="cursor-pointer select-none text-sm font-semibold">Ubah data cicilan</summary>
            <div className="mt-3">
              <InstallmentForm i={inst} custom={data.providers} recentKeys={recentProviderKeys(data.installments)} accounts={accounts} />
            </div>
          </details>

          <form action={deleteInstallment} className="card">
            <input type="hidden" name="id" value={inst.id} />
            <SubmitButton className="btn-danger w-full" pendingText="Menghapus…">
              <Icon name="trash" className="size-4" /> Hapus cicilan
            </SubmitButton>
            <p className="mt-2 text-center text-xs text-slate-600">Riwayat pembayarannya ikut terhapus. Pengeluaran yang sudah tercatat tetap ada.</p>
          </form>
        </div>
      </div>
    </div>
  );
}
