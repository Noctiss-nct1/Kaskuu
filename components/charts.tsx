import { rupiah, rupiahCompact } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

// Grafik SVG sederhana tanpa pustaka: dirender di server, tanpa JavaScript di browser.
// Setiap grafik punya teks alternatif; makna warna selalu didukung label/angka di sekitarnya.

export const CATEGORY_COLORS = [
  "#234aa5", "#0EA5E9", "#6366F1", "#14B8A6", "#F59E0B", "#EC4899", "#64748B", "#84CC16", "#A855F7",
];

/** Tren saldo (garis + area), nilai per hari berurutan. */
export async function TrendChart({ values, labels }: { values: number[]; labels: string[] }) {
  const t = await getT();
  const W = 320, H = 120, PX = 4, PY = 10;
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => PX + (i * (W - PX * 2)) / (values.length - 1);
  const y = (v: number) => H - PY - ((v - min) / span) * (H - PY * 2);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const area = `M${x(0)},${H - PY} L${pts.join(" L")} L${x(values.length - 1)},${H - PY} Z`;
  const first = values[0], last = values[values.length - 1];

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-32 w-full md:h-44"
        role="img"
        aria-label={t("Tren saldo {n} hari: dari {from} menjadi {to}. Terendah {min}, tertinggi {max}.", { n: values.length, from: rupiah(first), to: rupiah(last), min: rupiah(min), max: rupiah(max) })}
      >
        <path d={area} fill="#BFDBFE" opacity="0.5" className="anim-fade" />
        <polyline points={pts.join(" ")} className="anim-reveal" fill="none" stroke="#234aa5" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <line x1={x(values.length - 1)} y1={y(last)} x2={x(values.length - 1) + 0.01} y2={y(last)} stroke="#234aa5" strokeWidth="8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-slate-600">
        <span>{labels[0]}</span>
        <span>{labels[labels.length - 1]}</span>
      </figcaption>
    </figure>
  );
}

export interface Slice {
  label: string;
  value: number;
}

/** Donat pengeluaran per kategori. Rincian angka ada di daftar legenda di sebelahnya. */
export async function Donut({ slices, centerLabel }: { slices: Slice[]; centerLabel: string }) {
  const t = await getT();
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  const arcs = slices.reduce<{ len: number; start: number }[]>((acc, s) => {
    const prev = acc[acc.length - 1];
    acc.push({ len: (s.value / total) * C, start: prev ? prev.start + prev.len : 0 });
    return acc;
  }, []);
  return (
    <svg
      viewBox="0 0 140 140"
      className="anim-pop size-36 shrink-0"
      role="img"
      aria-label={t("Pengeluaran per kategori, total {total}: {list}", {
        total: rupiah(total),
        list: slices.map((s) => `${s.label} ${Math.round((s.value / total) * 100)}%`).join(", "),
      })}
    >
      <circle cx="70" cy="70" r={R} fill="none" stroke="#EFF6FF" strokeWidth="22" />
      {slices.map((s, i) => {
        const { len, start } = arcs[i];
        const dash = Math.max(len - 1.5, 0);
        return (
          <circle
            key={s.label}
            cx="70" cy="70" r={R} fill="none"
            stroke={CATEGORY_COLORS[i % CATEGORY_COLORS.length]}
            strokeWidth="22"
            strokeDasharray={`${dash} ${C - dash}`}
            strokeDashoffset={-start}
            transform="rotate(-90 70 70)"
          />
        );
      })}
      <text x="70" y="66" textAnchor="middle" className="fill-slate-600 text-[9px]">{centerLabel}</text>
      <text x="70" y="82" textAnchor="middle" className="fill-slate-900 text-[12px] font-bold">{rupiahCompact(total)}</text>
    </svg>
  );
}

export interface MonthBar {
  label: string;
  masuk: number;
  keluar: number;
}

/** Batang bulanan: pemasukan (hijau) dan pengeluaran (merah) berdampingan. Dibuat dari HTML agar teks tidak ikut membesar. */
export async function MonthlyBars({ data }: { data: MonthBar[] }) {
  const t = await getT();
  const max = Math.max(1, ...data.flatMap((d) => [d.masuk, d.keluar]));
  const h = (v: number) => (v > 0 ? `max(${(v / max) * 100}%, 3px)` : "0");

  return (
    <figure>
      <div
        role="img"
        aria-label={t("Pemasukan dan pengeluaran per bulan: {list}", {
          list: data.map((d) => t("{label} masuk {in}, keluar {out}", { label: d.label, in: rupiah(d.masuk), out: rupiah(d.keluar) })).join("; "),
        })}
        className="border-b border-blue-200"
      >
        <div className="flex h-36 items-end gap-2 sm:gap-4">
          {data.map((d, i) => (
            <div key={d.label} className="flex h-full flex-1 items-end justify-center gap-1">
              <div
                title={t("{label} · masuk {v}", { label: d.label, v: rupiah(d.masuk) })}
                className="anim-grow-y w-full max-w-6 rounded-t-md bg-green-600"
                style={{ height: h(d.masuk), animationDelay: `${i * 60}ms` }}
              />
              <div
                title={t("{label} · keluar {v}", { label: d.label, v: rupiah(d.keluar) })}
                className="anim-grow-y w-full max-w-6 rounded-t-md bg-red-600"
                style={{ height: h(d.keluar), animationDelay: `${i * 60 + 30}ms` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex gap-2 sm:gap-4" aria-hidden="true">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-[11px] text-slate-600">{d.label}</span>
        ))}
      </div>
      <figcaption className="mt-2 flex gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm bg-green-600" /> {t("Pemasukan")}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm bg-red-600" /> {t("Pengeluaran")}</span>
      </figcaption>
    </figure>
  );
}

/** Bilah progres anggaran: biru → amber di 80% → merah di 100%. Persentase selalu ditulis juga. */
export async function BudgetBar({ used, limit }: { used: number; limit: number }) {
  const t = await getT();
  const pct = limit > 0 ? (used / limit) * 100 : 0;
  const color = pct >= 100 ? "bg-red-600" : pct >= 80 ? "bg-amber-600" : "bg-blue-600";
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.round(pct))}
      aria-label={t("Terpakai {pct} persen", { pct: Math.round(pct) })}
      className="h-2.5 overflow-hidden rounded-full bg-blue-50"
    >
      <div className={`anim-grow-x h-full rounded-full ${color}`} style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  );
}
