import Link from "next/link";
import { SubmitButton } from "./action-form";
import { clearAllocPool } from "@/lib/actions";
import { AllocationForm } from "./allocation-form";
import { Icon } from "./icons";
import { Progress, badgeSource } from "./installment-ui";
import { Select } from "./select";
import { EmptyState } from "./txn-ui";
import { one, type AllocSettings, type getInstallments } from "@/lib/data";
import { fmtDate, rupiah } from "@/lib/format";
import { checkFunding, effectiveDue, installmentPlans, toCalcItems, type Period } from "@/lib/installment-calc";
import { REDISTRIBUTE_LABEL, simulate, targetPlan, type PlanItem, type Redistribute } from "@/lib/installment-plan";
import { isIsoDate, summarize } from "@/lib/installments";
import { priorityPlan } from "@/lib/priority";
import { reserveProgress } from "@/lib/reserve";
import { getLang, getT } from "@/lib/i18n/server";

const MODES: Redistribute[] = ["off", "kecil", "besar"];
const SHOWN_ROWS = 40;

type Data = Awaited<ReturnType<typeof getInstallments>>;

/** Tampilan halaman simulasi; data diambil oleh halaman pemanggil. */
export async function SimulationView({ data, settings, sp, today }: { data: Data; settings: AllocSettings; sp: Record<string, string | string[] | undefined>; today: string }) {
  const t = await getT();
  const lang = await getLang();
  /** Satuan waktu dengan jumlah ("3 minggu" / "3 weeks"). */
  const unit = (n: number, u: string) => (lang === "en" && n !== 1 ? `${t(u)}s` : t(u));

  const back = (
    <Link href="/cicilan" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-blue-600">
      <Icon name="chevron" className="size-4 rotate-180" /> {t("Cicilan")}
    </Link>
  );

  if (!data.ready) {
    return (
      <div className="space-y-4">
        {back}
        <section className="card border-amber-600/40 bg-amber-50">
          <h2 className="font-semibold text-amber-900">{t("Database perlu diperbarui")}</h2>
          <p className="mt-1 text-sm text-slate-700">{t("Jalankan SQL Tahap 3 dan 5 di Supabase, lalu muat ulang halaman ini.")}</p>
        </section>
      </div>
    );
  }

  const paidBy = new Map<string, number>();
  for (const p of data.payments) paidBy.set(p.installment_id, (paidBy.get(p.installment_id) ?? 0) + p.amount);

  // Cicilan fleksibel yang masih punya sisa: pembayarannya bebas, jadi bisa dialokasikan dan disimulasikan.
  // Cicilan bulanan ikut dibagi, tetapi jadwalnya tetap; untuknya dicek cukup tidaknya bagian sebelum jatuh tempo.
  const live = data.installments
    .filter((i) => !i.archived)
    .map((i) => ({ i, remaining: summarize(i, paidBy.get(i.id) ?? 0, today).remaining }))
    .filter((x) => x.remaining > 0);
  const flex = live.filter((x) => x.i.type === "fleksibel");
  const monthly = live.filter((x) => x.i.type === "bulanan");

  const start = isIsoDate(one(sp.mulai)) ? one(sp.mulai)! : today;
  const mode: Redistribute = MODES.includes(one(sp.alih) as Redistribute) ? (one(sp.alih) as Redistribute) : settings.redistribute;
  const period = settings.period as Period;
  const targetN = Number(one(sp.target));
  const targetUnit = (["hari", "minggu", "bulan"].includes(one(sp.satuan) ?? "") ? one(sp.satuan) : period) as Period;
  const showAll = one(sp.semua) === "1";

  const items: PlanItem[] = flex.map(({ i, remaining }) => ({ id: i.id, name: i.name, remaining, allocation: i.allocation ?? 0 }));
  const name = new Map(items.map((i) => [i.id, i.name]));
  // Bagian cicilan bulanan diambil dari dana yang sama, jadi simulasi fleksibel hanya memakai sisanya.
  const monthlyAlloc = monthly.reduce((s, x) => s + (x.i.allocation ?? 0), 0);
  const flexTotal = Math.max(0, settings.total - monthlyAlloc);
  const hasPlan = items.length > 0 && flexTotal > 0;
  const res = hasPlan ? simulate(items, flexTotal, period, start, mode) : null;
  const scenarios = hasPlan ? MODES.map((m) => ({ m, r: simulate(items, flexTotal, period, start, m) })) : [];
  const base = scenarios.find((s) => s.m === "off")?.r;
  const target = Number.isInteger(targetN) && targetN >= 1 && targetN <= 3650 ? targetPlan(items, targetN) : null;
  // Kebutuhan tiap cicilan: setoran minimal per periode agar tagihan terdekatnya terkumpul tepat waktu (sama seperti "Setoran per cicilan").
  const plans = new Map(installmentPlans(toCalcItems(live.map((x) => x.i), data.payments), today).map((p) => [p.id, p]));
  // Hitungan kebutuhan mengikuti tanggal mulai yang tersimpan (bukan hari ini), supaya cocok dengan rencana menyisihkan.
  const calcStart = settings.poolReady && settings.start ? settings.start : today;
  // Tanggal selesai menyisihkan (opsional): semua cicilan harus terkumpul paling lambat pada tanggal itu.
  const endDate = settings.endReady && settings.end && settings.end >= calcStart ? settings.end : null;
  const dueFor = (p: { due: string | null; overdue: boolean }) => (p.overdue ? p.due : effectiveDue(p.due, endDate));
  // Dana yang dimiliki disisihkan otomatis tiap periode sejak tanggal mulai; keadaannya dihitung dari tanggal hari ini.
  const reserve = settings.poolReady && settings.pool > 0 && settings.start
    ? (() => {
        const rItems = live.flatMap(({ i }) => {
          const plan = plans.get(i.id);
          return plan && (i.allocation ?? 0) > 0 ? [{ id: i.id, name: i.name, allocation: i.allocation ?? 0, target: plan.amount, due: dueFor(plan) }] : [];
        });
        return rItems.length > 0 ? { rItems, r: reserveProgress(settings.pool, settings.start!, today, period, rItems) } : null;
      })()
    : null;
  // Saran urutan pelunasan: dana yang dimiliki dialokasikan menurut prioritas (tunggakan, denda, jatuh tempo, tagihan kecil).
  const priority = settings.poolReady && settings.pool > 0
    ? (() => {
        const inputs = live.flatMap(({ i }) => {
          const plan = plans.get(i.id);
          return plan && (plan.overdue || plan.due) ? [{ id: i.id, name: i.name, amount: plan.amount, due: dueFor(plan), overdue: plan.overdue, lateFee: i.late_fee ?? 0 }] : [];
        });
        return inputs.length > 0 ? priorityPlan(settings.pool, calcStart, period, inputs) : null;
      })()
    : null;
  const monthlyChecks = (() => {
    return monthly.flatMap(({ i }) => {
      const plan = plans.get(i.id);
      if (!plan || !plan.due) return [];
      const stop = dueFor(plan)!;
      const chk = checkFunding({ ...plan, due: stop }, i.allocation ?? 0, period, today, calcStart);
      // Bila dana terbatas diisi, yang dihitung adalah perkiraan terkumpul pada jatuh tempo sesudah dana habis.
      const proj = reserve?.r.items.find((x) => x.id === i.id)?.projected;
      const limited = proj != null && proj < chk.covered && chk.covered >= plan.amount && proj < plan.amount;
      const eff = proj != null && (i.allocation ?? 0) > 0
        ? { ...chk, covered: Math.min(chk.covered, proj), shortfall: Math.max(0, plan.amount - Math.min(chk.covered, proj)), enough: Math.min(chk.covered, proj) >= plan.amount }
        : chk;
      return [{ i, plan, stop, chk: eff, limited }];
    });
  })();
  const rowsShown = res ? (showAll ? res.rows : res.rows.slice(0, SHOWN_ROWS)) : [];

  return (
    <div className="space-y-4">
      {back}
      <header>
        <h1 className="text-xl font-bold">{t("Alokasi & simulasi lunas")}</h1>
        <p className="text-sm text-slate-600">{t("Bagi dana ke semua cicilan dan lihat cukup tidaknya.")}</p>
      </header>

      {live.length === 0 ? (
        <EmptyState title={t("Belum ada cicilan yang berjalan")}>
          {t("Tambahkan cicilan dulu; setelah itu dana yang kamu sisihkan bisa dibagi ke semuanya di sini.")}
        </EmptyState>
      ) : (
        <div className="stagger grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <section className="card lg:sticky lg:top-6" aria-label={t("Alokasi")}>
            <h2 className="mb-3 text-sm font-semibold">{t("Dana & alokasi")}</h2>
            {!settings.ready && (
              <p className="mb-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{t("Menyimpan alokasi butuh SQL Tahap 5. Jalankan dulu di Supabase.")}</p>
            )}
            <AllocationForm
              period={period} total={settings.total} redistribute={settings.redistribute} hasFlex={flex.length > 0}
              pool={settings.pool} start={settings.start} poolReady={settings.poolReady} end={settings.end} endReady={settings.endReady} today={today}
              items={live.map(({ i, remaining }) => ({ id: i.id, name: i.name, remaining, allocation: i.allocation ?? 0, lateFee: i.late_fee ?? 0, bill: plans.get(i.id) ? { amount: plans.get(i.id)!.amount, due: plans.get(i.id)!.due, overdue: plans.get(i.id)!.overdue } : null, monthly: i.type === "bulanan", src: badgeSource(i, data.providers) }))}
            />
          </section>

          <div className="min-w-0 space-y-4">
            {priority && (
              <section className="card space-y-3" aria-label={t("Saran urutan pelunasan")}>
                <h2 className="text-sm font-semibold">{t("Saran urutan pelunasan")}</h2>
                <ol className="divide-y divide-slate-100 text-sm">
                  {priority.rows.map((r) => (
                    <li key={r.id} className="flex items-start gap-3 py-2.5">
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold tabular-nums">{r.rank}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{r.name}</span>
                        <span className="block text-xs text-slate-600">
                          {r.overdue ? t("Sudah jatuh tempo") : r.lateFee > 0 ? t("Denda {amount}", { amount: rupiah(r.lateFee) }) : t("Jatuh tempo {date}", { date: fmtDate(r.due!, lang) })}
                          {!r.overdue && r.lateFee > 0 ? ` · ${fmtDate(r.due!, lang)}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block whitespace-nowrap text-sm font-semibold tabular-nums">{rupiah(r.funded)}<span className="text-xs font-normal text-slate-600"> / {rupiah(r.amount)}</span></span>
                        <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.status === "penuh" ? "bg-green-50 text-green-800" : r.status === "sebagian" ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-700"}`}>
                          {r.status === "penuh" ? t("Tutup penuh") : r.status === "sebagian" ? t("Sebagian") : t("Belum tertutup")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                <p className={`text-xs font-medium ${priority.short > 0 ? "text-red-700" : "text-green-700"}`}>
                  {priority.short > 0
                    ? t("{n} dari {total} tertutup penuh. Kurang {amount}.", { n: priority.fullCount, total: priority.rows.length, amount: rupiah(priority.short) })
                    : t("Semua tertutup penuh. Sisa dana {amount}.", { amount: rupiah(priority.leftover) })}
                </p>
              </section>
            )}

            {reserve && (
              <section className="card space-y-3" aria-label={t("Dana yang sudah disisihkan")}>
                <h2 className="text-sm font-semibold">{t("Dana yang sudah disisihkan")}</h2>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-600">{t("Sudah disisihkan")}</p>
                    <p className="whitespace-nowrap text-lg font-bold tabular-nums">{rupiah(reserve.r.spent)}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-600">{t("Sisa dana")}</p>
                    <p className="whitespace-nowrap text-lg font-bold tabular-nums">{rupiah(reserve.r.left)}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600">
                  {settings.start && settings.start > today
                    ? t("Dana {amount} mulai disisihkan {date}.", { amount: rupiah(settings.pool), date: fmtDate(settings.start, lang) })
                    : t("Dana {amount} · mulai {date} · {n} {unit} berjalan", { amount: rupiah(settings.pool), date: fmtDate(settings.start!, lang), n: reserve.r.deposits, unit: unit(reserve.r.deposits, period) })}
                  {endDate ? ` · ${t("selesai {date}", { date: fmtDate(endDate, lang) })}` : ""}
                </p>
                <ul className="divide-y divide-slate-100 text-sm">
                  {reserve.rItems.map((it) => {
                    const st = reserve.r.items.find((x) => x.id === it.id)!;
                    return (
                      <li key={it.id} className="space-y-1.5 py-2.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate font-medium">{it.name}</span>
                          <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-600">
                            <span className="text-sm font-semibold text-slate-900">{rupiah(st.reserved)}</span> / {rupiah(st.target)}
                          </span>
                        </div>
                        <Progress value={st.target > 0 ? st.reserved / st.target : 0} label={it.name} />
                        <p className="text-xs text-slate-600">
                          {st.full
                            ? t("Target tercapai.")
                            : plans.get(it.id)?.due
                              ? (plans.get(it.id)!.due! <= today ? t("Sudah jatuh tempo {date}.", { date: fmtDate(plans.get(it.id)!.due!, lang) }) : t("Jatuh tempo {date}", { date: fmtDate(plans.get(it.id)!.due!, lang) }))
                              : t("Tanpa jatuh tempo")}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <p className={`text-xs font-medium ${reserve.r.exhaustedOn ? "text-amber-800" : "text-green-700"}`}>
                  {reserve.r.exhaustedOn
                    ? (reserve.r.lastFullDate
                        ? t("Dana cukup untuk setoran penuh sampai {date}; setelah itu habis.", { date: fmtDate(reserve.r.lastFullDate, lang) })
                        : t("Dana tidak cukup untuk satu setoran penuh."))
                    : t("Dana cukup sampai semua target tercapai.")}
                </p>
                <p className="text-xs text-slate-600">{t("Hitungan di layar; saldo dompet tidak berpindah.")}</p>
                <form action={clearAllocPool} className="border-t border-slate-100 pt-3">
                  <SubmitButton className="btn-danger btn-sm" pendingText="Menghapus…">
                    <Icon name="trash" className="size-4" /> {t("Hapus dana")}
                  </SubmitButton>
                  <p className="mt-2 text-xs text-slate-600">{t("Alokasi tiap cicilan tetap tersimpan.")}</p>
                </form>
              </section>
            )}

            {monthlyChecks.length > 0 && (
              <section className="card space-y-3" aria-label={t("Cicilan bulanan")}>
                <h2 className="text-sm font-semibold">{t("Cicilan bulanan: cukup sebelum jatuh tempo?")}</h2>
                <ul className="divide-y divide-slate-100 text-sm">
                  {monthlyChecks.map(({ i, plan, stop, chk, limited }) => (
                    <li key={i.id} className="py-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{i.name}</span>
                          <span className="block text-xs text-slate-600">
                            {plan.overdue ? t("Tunggakan {amount} sudah jatuh tempo", { amount: rupiah(plan.amount) }) : t("Tagihan {amount} · jatuh tempo {date}", { amount: rupiah(plan.amount), date: fmtDate(plan.due!, lang) })}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block whitespace-nowrap font-semibold tabular-nums">{(i.allocation ?? 0) > 0 ? rupiah(i.allocation ?? 0) : "—"}</span>
                          <span className="block text-xs text-slate-600">{t("per {period}", { period: t(period) })}</span>
                        </span>
                      </div>
                      {!plan.overdue && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {t("Disisihkan {from} sampai {to} · {n} {unit}", { from: fmtDate(calcStart, lang), to: fmtDate(stop, lang), n: chk.deposits, unit: unit(chk.deposits, period) })}
                        </p>
                      )}
                      <p className={`mt-1 text-xs font-medium ${chk.enough ? "text-green-700" : "text-red-700"}`}>
                        {chk.enough
                          ? t("Cukup: terkumpul {amount} sebelum jatuh tempo.", { amount: rupiah(chk.covered) })
                          : limited
                            ? t("Dana habis sebelum jatuh tempo: terkumpul {amount}, kurang {short}.", { amount: rupiah(chk.covered), short: rupiah(chk.shortfall) })
                            : (i.allocation ?? 0) > 0
                            ? t("Kurang {amount} pada jatuh tempo. Butuh minimal {need} per {period}.", { amount: rupiah(chk.shortfall), need: rupiah(chk.needed), period: t(period) })
                            : t("Belum dialokasikan. Butuh minimal {need} per {period}.", { need: rupiah(chk.needed), period: t(period) })}
                      </p>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-slate-600">{t("Panduan saja. Dihitung dari alokasi yang tersimpan.")}</p>
              </section>
            )}

            {flex.length > 0 && (<>
            <form action="/cicilan/simulasi" className="card grid gap-3 sm:grid-cols-2" aria-label={t("Pengaturan simulasi")}>
              <div>
                <label htmlFor="sim-start" className="label">{t("Mulai menyisihkan")}</label>
                <input id="sim-start" name="mulai" type="date" defaultValue={start} className="input" />
              </div>
              <div>
                <label htmlFor="sim-alih" className="label">{t("Alihkan alokasi yang bebas")}</label>
                <Select
                  id="sim-alih" name="alih" defaultValue={mode} title={t("Alihkan alokasi yang bebas")}
                  options={MODES.map((m) => ({ value: m, label: t(REDISTRIBUTE_LABEL[m]) }))}
                />
              </div>
              <div>
                <label htmlFor="sim-target" className="label">{t("Target lunas dalam (opsional)")}</label>
                <input id="sim-target" name="target" type="number" min={1} max={3650} defaultValue={target ? targetN : ""} placeholder={t("mis. 30")} className="input" />
              </div>
              <div>
                <label htmlFor="sim-unit" className="label">{t("Satuan target")}</label>
                <Select
                  id="sim-unit" name="satuan" defaultValue={targetUnit} title={t("Satuan target")}
                  options={[{ value: "hari", label: t("Hari") }, { value: "minggu", label: t("Minggu") }, { value: "bulan", label: t("Bulan") }]}
                />
              </div>
              <button className="btn-primary btn-sm sm:col-span-2 sm:w-fit">{t("Hitung ulang")}</button>
            </form>

            {!res ? (
              <EmptyState title={t("Isi dana yang disisihkan dulu")}>{t("Masukkan dana per {period} dan alokasi tiap cicilan di sebelah kiri, lalu simpan.", { period: t(period) })}</EmptyState>
            ) : (
              <>
                <section className="hero-navy rounded-3xl px-5 pb-8 pt-5 text-white shadow-sm" aria-label={t("Hasil simulasi")}>
                  <p className="text-sm font-medium text-blue-100">
                    {res.endDate ? t("Semua cicilan fleksibel lunas pada") : t("Perkiraan lunas")}
                  </p>
                  <p className="mt-1 text-3xl font-bold">{res.endDate ? fmtDate(res.endDate, lang) : t("Belum bisa dihitung")}</p>
                  <p className="mt-2 text-sm text-blue-100">
                    {res.periods != null ? <>{res.periods} {unit(res.periods, period)} · </> : null}
                    {t("disisihkan {amount} per {period} mulai {date}", { amount: rupiah(settings.total), period: t(period), date: fmtDate(start, lang) })} · {t(REDISTRIBUTE_LABEL[mode]).toLowerCase()}
                  </p>
                </section>

                {res.stuck.length > 0 && (
                  <p role="alert" className="rounded-xl border border-amber-600/40 bg-amber-50 p-3 text-sm text-amber-900">
                    {t("Belum dialokasikan:")} <strong>{res.stuck.map((s) => s.name).join(", ")}</strong>. {t("Beri alokasi atau nyalakan pengalihan supaya ikut lunas.")}
                  </p>
                )}
                {res.truncated && <p className="text-xs text-slate-600">{t("Simulasi dihentikan setelah 1.200 periode; tambah dana atau alokasi agar lebih cepat.")}</p>}

                <section className="card !p-0" aria-label={t("Per cicilan")}>
                  <h2 className="px-4 pt-4 text-sm font-semibold">{t("Per cicilan")}</h2>
                  <div className="overflow-x-auto overscroll-x-contain p-2">
                    <table className="w-full min-w-[34rem] text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
                      <thead className="text-xs text-slate-600">
                        <tr><th className="px-2 py-1.5 font-medium">{t("Cicilan")}</th><th className="px-2 py-1.5 text-right font-medium">{t("Sisa")}</th><th className="px-2 py-1.5 text-right font-medium">{t("Alokasi")}</th><th className="px-2 py-1.5 text-right font-medium">{t("Lunas pada")}</th><th className="px-2 py-1.5 text-right font-medium">{t("Bayar terakhir")}</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.map((it) => {
                          const d = res.done[it.id];
                          return (
                            <tr key={it.id}>
                              <td className="px-2 py-2 font-medium">{it.name}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{rupiah(it.remaining)}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{it.allocation ? rupiah(it.allocation) : "—"}</td>
                              <td className="px-2 py-2 text-right">{d ? <>{fmtDate(d.date, lang)}<span className="block text-xs text-slate-600">{d.n} {unit(d.n, period)}</span></> : "—"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">
                                {d ? rupiah(d.last) : "—"}
                                {d && it.allocation > 0 && d.last < it.allocation && <span className="block text-xs text-slate-600">{t("lebih kecil")}</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="card !p-0" aria-label={t("Perbandingan skenario")}>
                  <h2 className="px-4 pt-4 text-sm font-semibold">{t("Bandingkan pengalihan")}</h2>
                  <div className="overflow-x-auto overscroll-x-contain p-2">
                    <table className="w-full min-w-[28rem] text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
                      <thead className="text-xs text-slate-600">
                        <tr><th className="px-2 py-1.5 font-medium">{t("Skenario")}</th><th className="px-2 py-1.5 text-right font-medium">{t("Lunas semua")}</th><th className="px-2 py-1.5 text-right font-medium">{t("Lama")}</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {scenarios.map(({ m, r }) => {
                          const faster = base?.periods != null && r.periods != null ? base.periods - r.periods : 0;
                          return (
                            <tr key={m} className={m === mode ? "bg-blue-50/60 font-semibold" : ""}>
                              <td className="px-2 py-2">{t(REDISTRIBUTE_LABEL[m])}{m === mode && <span className="ml-2 text-xs font-normal text-blue-800">{t("dipakai")}</span>}</td>
                              <td className="px-2 py-2 text-right">{r.endDate ? fmtDate(r.endDate, lang) : t("Belum lunas")}</td>
                              <td className="px-2 py-2 text-right">{r.periods != null ? `${r.periods} ${unit(r.periods, period)}` : "—"}{faster > 0 && <span className="block text-xs font-normal text-green-700">{t("{n} {unit} lebih cepat", { n: faster, unit: unit(faster, period) })}</span>}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="card !p-0" aria-label={t("Jadwal pembayaran")}>
                  <h2 className="px-4 pt-4 text-sm font-semibold">{t("Jadwal pembayaran")}</h2>
                  <div className="overflow-x-auto overscroll-x-contain p-2">
                    <table className="w-full text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap" style={{ minWidth: `${14 + items.length * 7}rem` }}>
                      <thead className="text-xs text-slate-600">
                        <tr>
                          <th className="px-2 py-1.5 font-medium">{t("Ke||nomor")}</th><th className="px-2 py-1.5 font-medium">{t("Tanggal")}</th>
                          {items.map((it) => <th key={it.id} className="px-2 py-1.5 text-right font-medium">{it.name}</th>)}
                          <th className="px-2 py-1.5 text-right font-medium">{t("Total")}</th><th className="px-2 py-1.5 text-right font-medium">{t("Sisa utang")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rowsShown.map((row) => (
                          <tr key={row.n}>
                            <td className="px-2 py-2 tabular-nums">{row.n}</td>
                            <td className="px-2 py-2 whitespace-nowrap">{fmtDate(row.date, lang)}</td>
                            {items.map((it) => <td key={it.id} className="px-2 py-2 text-right tabular-nums">{row.pays[it.id] ? rupiah(row.pays[it.id]) : "—"}</td>)}
                            <td className="px-2 py-2 text-right font-semibold tabular-nums">{rupiah(row.total)}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{rupiah(row.left)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {res.rows.length > SHOWN_ROWS && (
                    <p className="px-4 pb-3 text-xs text-slate-600">
                      {showAll ? t("Menampilkan semua periode.") : t("Menampilkan {n} dari {total} periode.", { n: SHOWN_ROWS, total: res.rows.length })}{" "}
                      <Link
                        href={`/cicilan/simulasi?mulai=${start}&alih=${mode}${targetN ? `&target=${targetN}&satuan=${targetUnit}` : ""}${showAll ? "" : "&semua=1"}`}
                        className="font-medium text-blue-800 underline"
                      >
                        {showAll ? t("Tampilkan lebih sedikit") : t("Tampilkan semua")}
                      </Link>
                    </p>
                  )}
                </section>
              </>
            )}

            {target && (
              <section className="card space-y-3" aria-label={t("Hitung target")}>
                <h2 className="text-sm font-semibold">{t("Agar lunas dalam {n} {unit}", { n: targetN, unit: unit(targetN, targetUnit) })}</h2>
                <ul className="divide-y divide-slate-100 text-sm">
                  {target.perItem.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{name.get(p.id)}<span className="block text-xs text-slate-600">{t("sisa {amount}", { amount: rupiah(p.remaining) })}</span></span>
                      <span className="font-semibold tabular-nums">{rupiah(p.min)} / {t(targetUnit)}</span>
                    </li>
                  ))}
                </ul>
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p>{t("Tanpa pengalihan: total {amount} per {unit}.", { amount: rupiah(target.sumMin), unit: t(targetUnit) })}</p>
                  <p className="mt-1">{t("Dengan pengalihan alokasi bebas: cukup {amount} per {unit}.", { amount: rupiah(target.pooledMin), unit: t(targetUnit) })}</p>
                  {targetUnit !== period && <p className="mt-1 text-xs text-slate-600">{t("Satuan target ({unit}) berbeda dari periode simpanan ({period}); angkanya per {unit}.", { unit: t(targetUnit), period: t(period) })}</p>}
                  {settings.total > 0 && targetUnit === period && (
                    <p className={`mt-2 text-xs font-medium ${settings.total >= target.sumMin ? "text-green-700" : settings.total >= target.pooledMin ? "text-amber-800" : "text-red-700"}`}>
                      {settings.total >= target.sumMin
                        ? t("Dana yang kamu sisihkan sekarang sudah cukup.")
                        : settings.total >= target.pooledMin
                          ? t("Cukup bila pengalihan dinyalakan dan alokasi dibagi pas.")
                          : t("Dana sekarang ({amount}) belum cukup untuk target ini.", { amount: rupiah(settings.total) })}
                    </p>
                  )}
                </div>
              </section>
            )}
            </>)}
          </div>
        </div>
      )}
    </div>
  );
}
