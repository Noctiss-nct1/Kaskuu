import Link from "next/link";
import { AllocationForm } from "./allocation-form";
import { Icon } from "./icons";
import { badgeSource } from "./installment-ui";
import { Select } from "./select";
import { EmptyState } from "./txn-ui";
import { one, type AllocSettings, type getInstallments } from "@/lib/data";
import { fmtDate, rupiah } from "@/lib/format";
import type { Period } from "@/lib/installment-calc";
import { REDISTRIBUTE_LABEL, simulate, targetPlan, type PlanItem, type Redistribute } from "@/lib/installment-plan";
import { isIsoDate, summarize } from "@/lib/installments";

const MODES: Redistribute[] = ["off", "kecil", "besar"];
const SHOWN_ROWS = 40;

type Data = Awaited<ReturnType<typeof getInstallments>>;

/** Tampilan halaman simulasi; data diambil oleh halaman pemanggil. */
export function SimulationView({ data, settings, sp, today }: { data: Data; settings: AllocSettings; sp: Record<string, string | string[] | undefined>; today: string }) {

  const back = (
    <Link href="/cicilan" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-blue-600">
      <Icon name="chevron" className="size-4 rotate-180" /> Cicilan
    </Link>
  );

  if (!data.ready) {
    return (
      <div className="space-y-4">
        {back}
        <section className="card border-amber-600/40 bg-amber-50">
          <h2 className="font-semibold text-amber-900">Database perlu diperbarui</h2>
          <p className="mt-1 text-sm text-slate-700">Jalankan SQL Tahap 3 dan 5 di Supabase, lalu muat ulang halaman ini.</p>
        </section>
      </div>
    );
  }

  const paidBy = new Map<string, number>();
  for (const p of data.payments) paidBy.set(p.installment_id, (paidBy.get(p.installment_id) ?? 0) + p.amount);

  // Hanya cicilan fleksibel yang masih punya sisa: pembayarannya bebas, jadi bisa dialokasikan dan disimulasikan.
  const flex = data.installments
    .filter((i) => i.type === "fleksibel" && !i.archived)
    .map((i) => ({ i, remaining: summarize(i, paidBy.get(i.id) ?? 0, today).remaining }))
    .filter((x) => x.remaining > 0);

  const start = isIsoDate(one(sp.mulai)) ? one(sp.mulai)! : today;
  const mode: Redistribute = MODES.includes(one(sp.alih) as Redistribute) ? (one(sp.alih) as Redistribute) : settings.redistribute;
  const period = settings.period as Period;
  const targetN = Number(one(sp.target));
  const targetUnit = (["hari", "minggu", "bulan"].includes(one(sp.satuan) ?? "") ? one(sp.satuan) : period) as Period;
  const showAll = one(sp.semua) === "1";

  const items: PlanItem[] = flex.map(({ i, remaining }) => ({ id: i.id, name: i.name, remaining, allocation: i.allocation ?? 0 }));
  const name = new Map(items.map((i) => [i.id, i.name]));
  const hasPlan = items.length > 0 && (settings.total > 0);
  const res = hasPlan ? simulate(items, settings.total, period, start, mode) : null;
  const scenarios = hasPlan ? MODES.map((m) => ({ m, r: simulate(items, settings.total, period, start, m) })) : [];
  const base = scenarios.find((s) => s.m === "off")?.r;
  const target = Number.isInteger(targetN) && targetN >= 1 && targetN <= 3650 ? targetPlan(items, targetN) : null;
  const rowsShown = res ? (showAll ? res.rows : res.rows.slice(0, SHOWN_ROWS)) : [];

  return (
    <div className="space-y-4">
      {back}
      <header>
        <h1 className="text-xl font-bold">Alokasi &amp; simulasi lunas</h1>
        <p className="text-sm text-slate-600">Atur berapa yang disisihkan tiap {period}, bagi ke cicilan fleksibel, lalu lihat kapan semuanya lunas.</p>
      </header>

      {flex.length === 0 ? (
        <EmptyState title="Belum ada cicilan fleksibel yang berjalan">
          Alokasi dan simulasi dipakai untuk cicilan <strong>fleksibel</strong> (bayar kapan saja). Cicilan bulanan sudah punya jadwal tetap di halaman rinciannya.
        </EmptyState>
      ) : (
        <div className="stagger grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <section className="card lg:sticky lg:top-6" aria-label="Alokasi">
            <h2 className="mb-3 text-sm font-semibold">Dana &amp; alokasi</h2>
            {!settings.ready && (
              <p className="mb-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Menyimpan alokasi butuh SQL Tahap 5. Jalankan dulu di Supabase.</p>
            )}
            <AllocationForm
              period={period} total={settings.total} redistribute={settings.redistribute}
              items={flex.map(({ i, remaining }) => ({ id: i.id, name: i.name, remaining, allocation: i.allocation ?? 0, src: badgeSource(i, data.providers) }))}
            />
          </section>

          <div className="min-w-0 space-y-4">
            <form action="/cicilan/simulasi" className="card grid gap-3 sm:grid-cols-2" aria-label="Pengaturan simulasi">
              <div>
                <label htmlFor="sim-start" className="label">Mulai menyisihkan</label>
                <input id="sim-start" name="mulai" type="date" defaultValue={start} className="input" />
              </div>
              <div>
                <label htmlFor="sim-alih" className="label">Alihkan alokasi yang bebas</label>
                <Select
                  id="sim-alih" name="alih" defaultValue={mode} title="Alihkan alokasi yang bebas"
                  options={MODES.map((m) => ({ value: m, label: REDISTRIBUTE_LABEL[m] }))}
                />
              </div>
              <div>
                <label htmlFor="sim-target" className="label">Target lunas dalam (opsional)</label>
                <input id="sim-target" name="target" type="number" min={1} max={3650} defaultValue={target ? targetN : ""} placeholder="mis. 30" className="input" />
              </div>
              <div>
                <label htmlFor="sim-unit" className="label">Satuan target</label>
                <Select
                  id="sim-unit" name="satuan" defaultValue={targetUnit} title="Satuan target"
                  options={[{ value: "hari", label: "Hari" }, { value: "minggu", label: "Minggu" }, { value: "bulan", label: "Bulan" }]}
                />
              </div>
              <button className="btn-primary btn-sm sm:col-span-2 sm:w-fit">Hitung ulang</button>
            </form>

            {!res ? (
              <EmptyState title="Isi dana yang disisihkan dulu">Masukkan dana per {period} dan alokasi tiap cicilan di sebelah kiri, lalu simpan.</EmptyState>
            ) : (
              <>
                <section className="hero-navy rounded-3xl px-5 pb-8 pt-5 text-white shadow-sm" aria-label="Hasil simulasi">
                  <p className="text-sm font-medium text-blue-100">
                    {res.endDate ? "Semua cicilan fleksibel lunas pada" : "Perkiraan lunas"}
                  </p>
                  <p className="mt-1 text-3xl font-bold">{res.endDate ? fmtDate(res.endDate) : "Belum bisa dihitung"}</p>
                  <p className="mt-2 text-sm text-blue-100">
                    {res.periods != null ? <>{res.periods} {period} · </> : null}
                    disisihkan {rupiah(settings.total)} per {period} mulai {fmtDate(start)} · {REDISTRIBUTE_LABEL[mode].toLowerCase()}
                  </p>
                </section>

                {res.stuck.length > 0 && (
                  <p role="alert" className="rounded-xl border border-amber-600/40 bg-amber-50 p-3 text-sm text-amber-900">
                    Belum dialokasikan: <strong>{res.stuck.map((s) => s.name).join(", ")}</strong>. Beri alokasi atau nyalakan pengalihan supaya ikut lunas.
                  </p>
                )}
                {res.truncated && <p className="text-xs text-slate-600">Simulasi dihentikan setelah 1.200 periode; tambah dana atau alokasi agar lebih cepat.</p>}

                <section className="card !p-0" aria-label="Per cicilan">
                  <h2 className="px-4 pt-4 text-sm font-semibold">Per cicilan</h2>
                  <div className="overflow-x-auto overscroll-x-contain p-2">
                    <table className="w-full min-w-[34rem] text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
                      <thead className="text-xs text-slate-600">
                        <tr><th className="px-2 py-1.5 font-medium">Cicilan</th><th className="px-2 py-1.5 text-right font-medium">Sisa</th><th className="px-2 py-1.5 text-right font-medium">Alokasi</th><th className="px-2 py-1.5 text-right font-medium">Lunas pada</th><th className="px-2 py-1.5 text-right font-medium">Bayar terakhir</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.map((it) => {
                          const d = res.done[it.id];
                          return (
                            <tr key={it.id}>
                              <td className="px-2 py-2 font-medium">{it.name}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{rupiah(it.remaining)}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{it.allocation ? rupiah(it.allocation) : "—"}</td>
                              <td className="px-2 py-2 text-right">{d ? <>{fmtDate(d.date)}<span className="block text-xs text-slate-600">{d.n} {period}</span></> : "—"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">
                                {d ? rupiah(d.last) : "—"}
                                {d && it.allocation > 0 && d.last < it.allocation && <span className="block text-xs text-slate-600">lebih kecil</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="card !p-0" aria-label="Perbandingan skenario">
                  <h2 className="px-4 pt-4 text-sm font-semibold">Bandingkan pengalihan</h2>
                  <div className="overflow-x-auto overscroll-x-contain p-2">
                    <table className="w-full min-w-[28rem] text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
                      <thead className="text-xs text-slate-600">
                        <tr><th className="px-2 py-1.5 font-medium">Skenario</th><th className="px-2 py-1.5 text-right font-medium">Lunas semua</th><th className="px-2 py-1.5 text-right font-medium">Lama</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {scenarios.map(({ m, r }) => {
                          const faster = base?.periods != null && r.periods != null ? base.periods - r.periods : 0;
                          return (
                            <tr key={m} className={m === mode ? "bg-blue-50/60 font-semibold" : ""}>
                              <td className="px-2 py-2">{REDISTRIBUTE_LABEL[m]}{m === mode && <span className="ml-2 text-xs font-normal text-blue-800">dipakai</span>}</td>
                              <td className="px-2 py-2 text-right">{r.endDate ? fmtDate(r.endDate) : "Belum lunas"}</td>
                              <td className="px-2 py-2 text-right">{r.periods != null ? `${r.periods} ${period}` : "—"}{faster > 0 && <span className="block text-xs font-normal text-green-700">{faster} {period} lebih cepat</span>}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="card !p-0" aria-label="Jadwal pembayaran">
                  <h2 className="px-4 pt-4 text-sm font-semibold">Jadwal pembayaran</h2>
                  <div className="overflow-x-auto overscroll-x-contain p-2">
                    <table className="w-full text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap" style={{ minWidth: `${14 + items.length * 7}rem` }}>
                      <thead className="text-xs text-slate-600">
                        <tr>
                          <th className="px-2 py-1.5 font-medium">Ke</th><th className="px-2 py-1.5 font-medium">Tanggal</th>
                          {items.map((it) => <th key={it.id} className="px-2 py-1.5 text-right font-medium">{it.name}</th>)}
                          <th className="px-2 py-1.5 text-right font-medium">Total</th><th className="px-2 py-1.5 text-right font-medium">Sisa utang</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rowsShown.map((row) => (
                          <tr key={row.n}>
                            <td className="px-2 py-2 tabular-nums">{row.n}</td>
                            <td className="px-2 py-2 whitespace-nowrap">{fmtDate(row.date)}</td>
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
                      {showAll ? "Menampilkan semua periode." : `Menampilkan ${SHOWN_ROWS} dari ${res.rows.length} periode.`}{" "}
                      <Link
                        href={`/cicilan/simulasi?mulai=${start}&alih=${mode}${targetN ? `&target=${targetN}&satuan=${targetUnit}` : ""}${showAll ? "" : "&semua=1"}`}
                        className="font-medium text-blue-800 underline"
                      >
                        {showAll ? "Tampilkan lebih sedikit" : "Tampilkan semua"}
                      </Link>
                    </p>
                  )}
                </section>
              </>
            )}

            {target && (
              <section className="card space-y-3" aria-label="Hitung target">
                <h2 className="text-sm font-semibold">Agar lunas dalam {targetN} {targetUnit}</h2>
                <ul className="divide-y divide-slate-100 text-sm">
                  {target.perItem.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{name.get(p.id)}<span className="block text-xs text-slate-600">sisa {rupiah(p.remaining)}</span></span>
                      <span className="font-semibold tabular-nums">{rupiah(p.min)} / {targetUnit}</span>
                    </li>
                  ))}
                </ul>
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p>Tanpa pengalihan: total <span className="font-semibold tabular-nums">{rupiah(target.sumMin)}</span> per {targetUnit}.</p>
                  <p className="mt-1">Dengan pengalihan alokasi bebas: cukup <span className="font-semibold tabular-nums">{rupiah(target.pooledMin)}</span> per {targetUnit}.</p>
                  {targetUnit !== period && <p className="mt-1 text-xs text-slate-600">Satuan target ({targetUnit}) berbeda dari periode simpanan ({period}); angkanya per {targetUnit}.</p>}
                  {settings.total > 0 && targetUnit === period && (
                    <p className={`mt-2 text-xs font-medium ${settings.total >= target.sumMin ? "text-green-700" : settings.total >= target.pooledMin ? "text-amber-800" : "text-red-700"}`}>
                      {settings.total >= target.sumMin
                        ? "Dana yang kamu sisihkan sekarang sudah cukup."
                        : settings.total >= target.pooledMin
                          ? "Cukup bila pengalihan dinyalakan dan alokasi dibagi pas."
                          : `Dana sekarang (${rupiah(settings.total)}) belum cukup untuk target ini.`}
                    </p>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
