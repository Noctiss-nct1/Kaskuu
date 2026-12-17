// SEMENTARA: pratinjau tampilan dengan data palsu. Dihapus setelah pemeriksaan visual.
import { BudgetBar, CATEGORY_COLORS, Donut, MonthlyBars, TrendChart } from "@/components/charts";
import { Icon } from "@/components/icons";
import { AppShell } from "@/components/app-shell";
import { Emblem } from "@/components/emblem";
import { NotifMenu } from "@/components/notif-menu";
import { AddFab } from "@/components/add-fab";
import { ReviewCard } from "@/components/review-card";
import { Amount, TxnRow, type TxnRowData } from "@/components/txn-ui";
import { rupiah } from "@/lib/format";

const mk = (i: number, over: Partial<TxnRowData>): TxnRowData => ({
  id: String(i), account_id: "a", category_id: "c", type: "keluar", amount: 11360,
  occurred_at: "2026-12-13T00:01:19.000Z", merchant: "Axis", note: null, status: "tercatat", source: "email",
  bank_key: "bca", source_last4: "4821", ref_bank: "1", confidence: 0.96, raw_message_id: null,
  accounts: { name: "BCA Tabungan" }, categories: { name: "Makanan & Minuman", icon: "🍜" }, ...over,
});
const rows = [
  mk(1, {}),
  mk(2, { merchant: "SITI AMINAH", amount: 1500000, categories: { name: "Transfer", icon: "🔁" } }),
  mk(3, { source: "manual", merchant: "Indomaret", amount: 48500, categories: { name: "Belanja", icon: "🛍️" } }),
  mk(4, { type: "masuk", merchant: "PT MAJU JAYA", amount: 8500000, status: "perlu_ditinjau", categories: { name: "Gaji", icon: "💼" } }),
];
const accounts = [{ id: "a", name: "BCA Tabungan", archived: false }, { id: "b", name: "Mandiri", archived: false }, { id: "c", name: "Tunai", archived: false }];
const categories = [
  { id: "1", name: "Makanan & Minuman", icon: "🍜", type: "keluar" as const }, { id: "2", name: "Transportasi", icon: "🚗", type: "keluar" as const },
  { id: "3", name: "Belanja", icon: "🛍️", type: "keluar" as const }, { id: "4", name: "Gaji", icon: "💼", type: "masuk" as const },
];

export default function Preview() {
  const series = Array.from({ length: 30 }, (_, i) => 6_000_000 + Math.sin(i / 4) * 900_000 + i * 60_000);
  const slices = [
    { label: "Makanan & Minuman", value: 1_250_000 }, { label: "Transfer", value: 1_500_000 },
    { label: "Belanja", value: 640_000 }, { label: "Transportasi", value: 310_000 },
  ];
  const total = slices.reduce((s, x) => s + x.value, 0);
  return (
    <AppShell initialCollapsed={false} pending={3}>
      <main className="stagger mx-auto w-full max-w-3xl space-y-4 px-4 pb-40 pt-5 md:mx-0 md:max-w-[90rem] md:px-8 md:pb-24 md:pt-8">
        <div className="mb-3 flex items-center justify-end gap-2">
          <NotifMenu items={[
            { id: "1", level: "danger", title: "ShopeePay - Kulkas terlambat", detail: "sisa Rp 2.500.000 · sejak 25 Nov 2026", href: "#" },
            { id: "2", level: "warn", title: "3 transaksi perlu ditinjau", detail: "Transaksi otomatis menunggu persetujuanmu", href: "#" },
          ]} />
          <button className="inline-flex size-11 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 shadow-sm md:w-auto md:px-4" aria-label="Keluar">
            <Icon name="logout" className="size-5" /><span className="hidden md:inline">Keluar</span>
          </button>
        </div>
        <header>
          <p className="text-xs font-medium text-slate-600">Desember 2026</p>
          <h1 className="text-xl font-bold text-slate-900">Beranda</h1>
        </header>
        <section className="hero-navy rounded-3xl px-5 pb-8 pt-5 text-white shadow-sm">
          <Emblem variant="gold" className="pointer-events-none absolute right-5 top-4 h-[calc(100%-2.75rem)] w-auto" />
          <p className="text-sm font-medium text-blue-100">Total saldo</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{rupiah(6_842_150)}</p>
          <p className="mt-2 text-sm text-blue-100">Bulan ini bersih <span className="font-semibold text-white">+{rupiah(4_800_000)}</span></p>
        </section>
        <div className="flex min-h-12 items-center gap-3 rounded-xl border border-amber-600/40 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900">
          <Icon name="inbox" /><span className="flex-1">3 transaksi otomatis perlu ditinjau</span><Icon name="chevron" className="size-4" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="card"><p className="text-xs font-medium text-slate-600">Pemasukan bulan ini</p><Amount type="masuk" value={8_500_000} className="text-base" /></div>
          <div className="card"><p className="text-xs font-medium text-slate-600">Pengeluaran bulan ini</p><Amount type="keluar" value={3_700_000} className="text-base" /></div>
        </div>
        <section className="card"><h2 className="mb-2 text-sm font-semibold">Tren saldo 30 hari</h2><TrendChart values={series} labels={["14 Nov 2026", "13 Des 2026"]} /></section>
        <section className="card">
          <h2 className="mb-3 text-sm font-semibold">Pengeluaran per kategori</h2>
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <Donut slices={slices} centerLabel="Total" />
            <ul className="w-full space-y-2">
              {slices.map((s, i) => (
                <li key={s.label} className="flex items-center gap-2 text-sm">
                  <i className="size-3 shrink-0 rounded-sm" style={{ background: CATEGORY_COLORS[i] }} />
                  <span className="min-w-0 flex-1 truncate">{s.label}</span>
                  <span className="text-xs text-slate-600">{Math.round((s.value / total) * 100)}%</span>
                  <span className="w-28 text-right font-semibold tabular-nums">{rupiah(s.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 text-sm font-semibold">Tren 6 bulan</h2>
          <MonthlyBars data={["Jul 26", "Agu 26", "Sep 26", "Okt 26", "Nov 26", "Des 26"].map((label, i) => ({ label, masuk: 7_000_000 + i * 300_000, keluar: 3_000_000 + ((i * 7) % 5) * 500_000 }))} />
        </section>
        <section className="card space-y-3">
          <h2 className="text-sm font-semibold">Anggaran</h2>
          {[[400_000, 1_500_000, "🍜 Makanan"], [1_300_000, 1_500_000, "🛍️ Belanja"], [320_000, 300_000, "🎬 Hiburan"]].map(([u, l, n]) => (
            <div key={String(n)}><div className="mb-1 flex justify-between text-sm"><span>{n}</span><span className="font-semibold">{Math.round((Number(u) / Number(l)) * 100)}%</span></div><BudgetBar used={Number(u)} limit={Number(l)} /></div>
          ))}
        </section>
        <section>
          <h2 className="mb-1 text-sm font-semibold">Transaksi terbaru</h2>
          <div className="card !p-1">{rows.map((t) => <TxnRow key={t.id} t={t} />)}</div>
        </section>
        <section>
          <h2 className="mb-1 text-sm font-semibold">Kartu tinjauan</h2>
          <ul>
            <ReviewCard accounts={accounts} categories={categories}
              item={{ id: "r1", type: "masuk", amount: 8500000, merchant: "PT MAJU JAYA", note: null, occurred_at: "2026-12-13T02:00:00Z", account_id: null, category_id: null, confidence: 0.6, source: "teks", source_last4: "4821", bank_key: "bca", sender: null, rawText: "Anda menerima transfer Rp 8.500.000 dari PT MAJU JAYA" }} />
          </ul>
        </section>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary">Primary</button><button className="btn-soft">Soft</button>
          <button className="btn-ghost">Ghost</button><button className="btn-danger">Danger</button>
          <button className="btn-primary btn-sm">Kecil</button>
          <span className="chip">Chip</span><span className="chip chip-active">Aktif</span>
        </div>
      </main>
      <AddFab accounts={accounts} categories={categories} />
    </AppShell>
  );
}
