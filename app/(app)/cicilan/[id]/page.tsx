import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { InstallmentForm } from "@/components/installment-form";
import { InstallmentPlans } from "@/components/installment-plans";
import { badgeSource, Progress, recentProviderKeys, StatusChip } from "@/components/installment-ui";
import { PayForm, type LinkableTxn } from "@/components/pay-form";
import { ProviderBadge } from "@/components/provider-badge";
import { deleteInstallment, deletePayment } from "@/lib/actions";
import { getAccounts, getInstallments, getSession } from "@/lib/data";
import { dayKey, fmtDate, fmtDateTime, rupiah } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { installmentPlans, toCalcItems } from "@/lib/installment-calc";
import { summarize } from "@/lib/installments";
import { PROVIDER_BY_KEY } from "@/lib/providers";

export async function generateMetadata() {
  return { title: (await getT())("Rincian cicilan") };
}

export default async function RincianCicilan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const lang = await getLang();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getSession();
  const [data, accounts] = await Promise.all([getInstallments(), getAccounts()]);
  const inst = data.installments.find((i) => i.id === id);
  if (!inst) notFound();

  const today = dayKey(new Date());
  const payments = data.payments.filter((p) => p.installment_id === id);
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const s = summarize(inst, paid, today);
  const plans = installmentPlans(toCalcItems([inst], payments), today);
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
    .filter((x) => !used.has(x.id) && x.kind !== "transfer" && x.kind !== "tabungan")
    .map((x) => ({ id: x.id, amount: Number(x.amount), occurred_at: x.occurred_at, label: (x.merchant || x.note || t("Pengeluaran")).slice(0, 40) }));

  const suggested = s.next?.amount ?? 0;
  const defaultAccount = inst.account_id ?? accounts.find((a) => a.is_fund && !a.archived)?.id ?? "";

  return (
    <div className="space-y-4">
      <Link href="/cicilan" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-blue-600">
        <Icon name="chevron" className="size-4 rotate-180" /> {t("Cicilan")}
      </Link>

      <header className="flex items-center gap-3">
        <ProviderBadge src={badgeSource(inst, data.providers)} size={52} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{inst.name}</h1>
          <p className="text-sm text-slate-600">
            {providerLabel ? `${providerLabel} · ` : ""}{inst.type === "bulanan" ? t("Cicilan bulanan") : t("Cicilan fleksibel")}
          </p>
        </div>
        <StatusChip status={s.status} />
      </header>

      <div className="stagger grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0 space-y-4">
          <section className="card space-y-3" aria-label={t("Ringkasan")}>
            <div className="grid grid-cols-3 gap-2 text-[13px] sm:gap-3 sm:text-sm">
              <div className="min-w-0"><p className="text-xs text-slate-600">{t("Total")}</p><p className="whitespace-nowrap font-semibold tabular-nums">{rupiah(s.total)}</p></div>
              <div className="min-w-0"><p className="text-xs text-slate-600">{t("Dibayar")}</p><p className="whitespace-nowrap font-semibold tabular-nums text-green-700">{rupiah(s.paid)}</p></div>
              <div className="min-w-0"><p className="text-xs text-slate-600">{t("Sisa")}</p><p className="whitespace-nowrap font-semibold tabular-nums">{rupiah(s.remaining)}</p></div>
            </div>
            <Progress value={s.progress} label={t("Progres pembayaran")} />
            <p className="text-xs text-slate-600">
              {s.status === "lunas"
                ? t("Cicilan ini sudah lunas.")
                : s.next
                  ? `${t("Berikutnya:")} ${rupiah(s.next.amount)}${s.next.due ? ` · ${t("jatuh tempo {date}", { date: fmtDate(s.next.due, lang) })}` : ` · ${t("kapan saja")}`}`
                  : null}
              {s.overdueCount > 0 && inst.type === "bulanan" ? ` · ${t("{n} tagihan terlambat", { n: s.overdueCount })}` : ""}
            </p>
            {inst.type === "fleksibel" && (inst.borrowed_on || inst.due_on) && (
              <p className="text-xs text-slate-600">
                {inst.borrowed_on ? t("Mulai pinjam {date}", { date: fmtDate(inst.borrowed_on, lang) }) : ""}
                {inst.borrowed_on && inst.due_on ? " · " : ""}
                {inst.due_on ? t("Jatuh tempo {date}", { date: fmtDate(inst.due_on, lang) }) : ""}
              </p>
            )}
            {inst.note && <p className="text-sm text-slate-700">{inst.note}</p>}
          </section>

          <InstallmentPlans plans={plans} single />

          {s.bills && (
            <section className="card !p-0" aria-label={t("Jadwal tagihan")}>
              <h2 className="px-4 pt-4 text-sm font-semibold">{t("Jadwal tagihan")}</h2>
              <div className="overflow-x-auto overscroll-x-contain p-2" tabIndex={0} role="region" aria-label={t("Jadwal tagihan (geser ke samping bila terpotong)")}>
                <table className="w-full min-w-max text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
                  <thead className="text-xs text-slate-600">
                    <tr className="border-b border-slate-200">
                      <th className="px-3 py-2 text-center font-medium">{t("Ke||nomor")}</th>
                      <th className="px-3 py-2 font-medium">{t("Jatuh tempo")}</th>
                      <th className="px-3 py-2 text-right font-medium">{t("Tagihan||kolom")}</th>
                      <th className="px-3 py-2 text-right font-medium">{t("Sisa")}</th>
                      <th className="px-3 py-2 font-medium">{t("Status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {s.bills.map((b) => (
                      <tr key={b.n}>
                        <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">{b.n}</td>
                        <td className="px-3 py-2.5">{fmtDate(b.due, lang)}</td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums">{rupiah(b.amount)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{rupiah(b.remaining)}</td>
                        <td className="px-3 py-2.5"><StatusChip status={b.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-4 pb-3 text-xs text-slate-600 sm:hidden">{t("Geser tabel ke samping bila ada yang terpotong.")}</p>
            </section>
          )}

          <section className="card" aria-label={t("Riwayat pembayaran")}>
            <h2 className="mb-2 text-sm font-semibold">{t("Riwayat pembayaran")}</h2>
            {payments.length === 0 ? (
              <p className="text-sm text-slate-600">{t("Belum ada pembayaran.")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold tabular-nums">{rupiah(p.amount)}</span>
                      <span className="block text-xs text-slate-600">
                        {fmtDateTime(p.paid_at, lang)}
                        {p.transaction_id ? (p.txn_created ? ` · ${t("dari dompet")}` : ` · ${t("transaksi tertaut")}`) : ` · ${t("dicatat saja")}`}
                        {p.note ? ` · ${p.note}` : ""}
                      </span>
                    </span>
                    {p.transaction_id && <Link href={`/transaksi/${p.transaction_id}`} className="text-xs font-medium text-blue-600">{t("Lihat transaksi")}</Link>}
                    <form action={deletePayment}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn-ghost btn-sm" aria-label={t("Hapus pembayaran {amount}", { amount: rupiah(p.amount) })}><Icon name="trash" className="size-4" /></button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-slate-600">{t("Menghapus pembayaran juga menghapus pengeluaran yang dibuat olehnya (saldo dihitung ulang). Transaksi yang hanya ditautkan tidak ikut terhapus.")}</p>
          </section>
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          {s.status !== "lunas" && (
            <section className="card" aria-label={t("Bayar cicilan")}>
              <h2 className="mb-3 text-sm font-semibold">{t("Bayar cicilan")}</h2>
              <PayForm
                installmentId={inst.id} suggested={suggested} remaining={s.remaining}
                accounts={accounts} defaultAccountId={defaultAccount} linkable={linkable}
              />
            </section>
          )}

          <details className="card">
            <summary className="cursor-pointer select-none text-sm font-semibold">{t("Ubah data cicilan")}</summary>
            <div className="mt-3">
              <InstallmentForm i={inst} custom={data.providers} recentKeys={recentProviderKeys(data.installments)} accounts={accounts} />
            </div>
          </details>

          <form action={deleteInstallment} className="card">
            <input type="hidden" name="id" value={inst.id} />
            <SubmitButton className="btn-danger w-full" pendingText="Menghapus…">
              <Icon name="trash" className="size-4" /> {t("Hapus cicilan")}
            </SubmitButton>
            <p className="mt-2 text-center text-xs text-slate-600">{t("Riwayat pembayarannya ikut terhapus. Pengeluaran yang sudah tercatat tetap ada.")}</p>
          </form>
        </div>
      </div>
    </div>
  );
}
