// Alokasi dan simulasi pelunasan cicilan fleksibel (fungsi murni). Tanggal berupa teks "YYYY-MM-DD" menurut WITA.

import { depositDate, type Period } from "./installment-calc";

export type Redistribute = "off" | "kecil" | "besar";

export const REDISTRIBUTE_LABEL: Record<Redistribute, string> = {
  off: "Tidak dialihkan",
  kecil: "Alihkan ke yang terkecil dulu",
  besar: "Alihkan ke yang terbesar dulu",
};

export interface PlanItem {
  id: string;
  name: string;
  /** Sisa utang saat ini. */
  remaining: number;
  /** Alokasi per periode untuk cicilan ini. */
  allocation: number;
}

export interface PeriodRow {
  n: number;
  date: string;
  /** Pembayaran tiap cicilan pada periode ini (hanya yang membayar). */
  pays: Record<string, number>;
  total: number;
  /** Sisa seluruh utang setelah periode ini. */
  left: number;
}

export interface Done {
  /** Periode ke-berapa lunas. */
  n: number;
  date: string;
  /** Pembayaran pada periode terakhir (bisa lebih kecil dari alokasi). */
  last: number;
}

export interface PlanResult {
  rows: PeriodRow[];
  done: Record<string, Done>;
  /** Jumlah periode sampai semuanya lunas (null bila ada yang tidak pernah lunas). */
  periods: number | null;
  /** Tanggal lunas terakhir (null bila ada yang tidak pernah lunas). */
  endDate: string | null;
  /** Cicilan yang tidak pernah lunas (alokasi 0 dan tidak ada pengalihan). */
  stuck: { id: string; name: string }[];
  allocated: number;
  unallocated: number;
  /** Simulasi dihentikan karena melewati batas periode. */
  truncated: boolean;
}

export const MAX_PERIODS = 1200;

/**
 * Simulasi: tiap periode, tiap cicilan dibayar sebesar alokasinya (maksimal sisa utangnya).
 * Bila `mode` bukan "off", dana yang bebas (belum dialokasikan + yang dilepas cicilan yang sudah lunas)
 * dialihkan ke cicilan lain: yang sisanya terkecil dulu ("kecil") atau terbesar dulu ("besar").
 */
export function simulate(
  items: PlanItem[], total: number, period: Period, start: string, mode: Redistribute, maxPeriods = MAX_PERIODS,
): PlanResult {
  const rem = new Map(items.map((i) => [i.id, Math.max(0, i.remaining)]));
  const names = new Map(items.map((i) => [i.id, i.name]));
  const allocated = items.reduce((s, i) => s + (rem.get(i.id)! > 0 ? i.allocation : 0), 0);
  const rows: PeriodRow[] = [];
  const done: Record<string, Done> = {};
  let totalLeft = [...rem.values()].reduce((s, v) => s + v, 0);
  const result = (periods: number | null, truncated: boolean): PlanResult => {
    const stuck = items.filter((i) => rem.get(i.id)! > 0 && !done[i.id]).map((i) => ({ id: i.id, name: names.get(i.id)! }));
    const dates = Object.values(done).map((d) => d.date);
    return {
      rows, done, periods: stuck.length ? null : periods,
      endDate: stuck.length || dates.length === 0 ? null : dates.reduce((a, b) => (a > b ? a : b)),
      stuck, allocated, unallocated: Math.max(0, total - allocated), truncated,
    };
  };

  for (const i of items) if (rem.get(i.id) === 0) done[i.id] = { n: 0, date: start, last: 0 };
  if (totalLeft === 0) return result(0, false);

  for (let n = 1; n <= maxPeriods; n++) {
    const date = depositDate(start, period, n);
    const pays: Record<string, number> = {};
    let pool = total;

    for (const i of items) {
      const r = rem.get(i.id)!;
      if (r <= 0 || i.allocation <= 0) continue;
      const pay = Math.min(i.allocation, r, pool);
      if (pay <= 0) continue;
      pays[i.id] = pay;
      pool -= pay;
      rem.set(i.id, r - pay);
    }

    if (mode !== "off" && pool > 0) {
      const open = items.filter((i) => rem.get(i.id)! > 0).sort((a, b) => (mode === "kecil" ? rem.get(a.id)! - rem.get(b.id)! : rem.get(b.id)! - rem.get(a.id)!));
      for (const i of open) {
        if (pool <= 0) break;
        const extra = Math.min(pool, rem.get(i.id)!);
        pays[i.id] = (pays[i.id] ?? 0) + extra;
        pool -= extra;
        rem.set(i.id, rem.get(i.id)! - extra);
      }
    }

    const paid = Object.values(pays).reduce((s, v) => s + v, 0);
    if (paid === 0) return result(n - 1, false); // tidak ada yang bisa dibayar lagi
    totalLeft -= paid;
    rows.push({ n, date, pays, total: paid, left: totalLeft });
    for (const id of Object.keys(pays)) if (rem.get(id) === 0 && !done[id]) done[id] = { n, date, last: pays[id] };
    if (totalLeft === 0) return result(n, false);
  }
  return result(maxPeriods, true);
}

export interface TargetPlan {
  perItem: { id: string; name: string; remaining: number; min: number }[];
  /** Jumlah alokasi minimum bila tiap cicilan harus lunas sendiri dalam N periode (tanpa pengalihan). */
  sumMin: number;
  /** Total per periode yang cukup bila dana yang bebas dialihkan (utang digabung). */
  pooledMin: number;
  totalRemaining: number;
}

/** Hitung terbalik: agar semuanya lunas dalam `n` periode, berapa alokasi minimum per cicilan dan total per periode. */
export function targetPlan(items: { id: string; name: string; remaining: number }[], n: number): TargetPlan | null {
  if (!Number.isInteger(n) || n < 1) return null;
  const open = items.filter((i) => i.remaining > 0);
  const perItem = open.map((i) => ({ id: i.id, name: i.name, remaining: i.remaining, min: Math.ceil(i.remaining / n) }));
  const totalRemaining = open.reduce((s, i) => s + i.remaining, 0);
  return {
    perItem,
    sumMin: perItem.reduce((s, i) => s + i.min, 0),
    pooledMin: Math.ceil(totalRemaining / n),
    totalRemaining,
  };
}

/** Banyaknya periode sampai lunas untuk satu cicilan: ceil(sisa / alokasi). Null bila alokasi 0. */
export function periodsToPayOff(remaining: number, allocation: number): number | null {
  if (remaining <= 0) return 0;
  if (allocation <= 0) return null;
  return Math.ceil(remaining / allocation);
}

export type AllocationCheck = { ok: true; allocated: number } | { ok: false; error: string };

/** Total alokasi tidak boleh melebihi dana yang disisihkan per periode. */
export function checkAllocation(total: number, allocations: number[]): AllocationCheck {
  if (allocations.some((a) => !Number.isInteger(a) || a < 0)) return { ok: false, error: "Alokasi harus berupa angka bulat, 0 atau lebih." };
  const allocated = allocations.reduce((s, a) => s + a, 0);
  if (allocated > total) return { ok: false, error: "Total alokasi melebihi dana yang disisihkan per periode." };
  return { ok: true, allocated };
}

/**
 * Membagi `total` rata ke sejumlah cicilan. Tiap cicilan paling banyak mendapat `caps[i]` (sisanya);
 * kelebihannya dialihkan ke cicilan lain. Sisa pembulatan (beberapa rupiah) jatuh ke cicilan paling atas.
 */
export function splitEvenly(total: number, caps: number[]): number[] {
  const out = caps.map(() => 0);
  let left = Math.max(0, Math.floor(total));
  let open = caps.map((_, i) => i).filter((i) => caps[i] > 0);
  while (left > 0 && open.length > 0) {
    const share = Math.floor(left / open.length);
    if (share === 0) {
      for (const i of open) {
        if (left === 0) break;
        out[i] += 1;
        left -= 1;
      }
      break;
    }
    let spent = 0;
    for (const i of open) {
      const give = Math.min(share, caps[i] - out[i]);
      out[i] += give;
      spent += give;
    }
    left -= spent;
    open = open.filter((i) => out[i] < caps[i]);
  }
  return out;
}

/**
 * Membagi `total` sebanding dengan sisa tiap cicilan (sisa lebih besar, bagian lebih besar).
 * Tidak pernah melebihi sisa; bila dana lebih dari seluruh sisa, tiap cicilan mendapat sisanya penuh.
 * Sisa pembulatan diberikan ke bagian pecahan terbesar (seri: cicilan paling atas).
 */
export function splitProportional(total: number, caps: number[]): number[] {
  const sum = caps.reduce((s, c) => s + Math.max(0, c), 0);
  const t = Math.max(0, Math.floor(total));
  if (sum === 0 || t === 0) return caps.map(() => 0);
  if (t >= sum) return caps.map((c) => Math.max(0, c));
  const exact = caps.map((c) => (Math.max(0, c) * t) / sum);
  const out = exact.map(Math.floor);
  let left = t - out.reduce((s, v) => s + v, 0);
  const order = exact.map((e, i) => ({ i, frac: e - Math.floor(e) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (left === 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}
