// Kalkulator kurang/lebih cicilan per tanggal (fungsi murni). Tanggal berupa teks "YYYY-MM-DD" menurut WITA.

import { dayKey } from "./format";
import { buildBills, clampedDate, daysInMonth, diffDays, type InstallmentRow } from "./installments";

export interface CalcInstallment {
  id: string;
  name: string;
  row: InstallmentRow;
  /** Total yang sudah dibayar sampai tanggal yang dihitung. */
  paid: number;
}

export interface Line {
  id: string;
  name: string;
  /** Jatuh tempo tagihan (null untuk cicilan fleksibel tanpa jatuh tempo). */
  due: string | null;
  amount: number;
}

/**
 * Kewajiban yang belum terbayar sampai tanggal `asOf` (termasuk).
 * Bulanan: sisa tiap tagihan yang jatuh tempo pada atau sebelum `asOf`.
 * Fleksibel: seluruh sisa utang, dihitung sejak mulai pinjam / jatuh tempo (bila diisi).
 */
export function obligationLines(c: CalcInstallment, asOf: string, feeDate: string = asOf): Line[] {
  const r = c.row;
  if (r.type === "bulanan") {
    const bills = buildBills(
      { amount: Number(r.monthly_amount), dueDay: Number(r.due_day), start: r.start_date!, tenor: Number(r.tenor), lateFee: Number(r.late_fee ?? 0) },
      c.paid, feeDate,
    );
    return bills.filter((b) => b.due <= asOf && b.remaining > 0).map((b) => ({ id: c.id, name: c.name, due: b.due, amount: b.remaining }));
  }
  const remaining = Math.max(0, Number(r.total_debt) - c.paid);
  if (remaining <= 0) return [];
  if (r.borrowed_on && r.borrowed_on > asOf) return [];
  if (r.due_on && r.due_on > asOf) return [];
  return [{ id: c.id, name: c.name, due: r.due_on, amount: remaining }];
}

export type Verdict = "kurang" | "lebih" | "pas";

export interface Shortfall {
  asOf: string;
  obligation: number;
  fund: number;
  /** dana − kewajiban: negatif = kurang, positif = lebih. */
  diff: number;
  verdict: Verdict;
  /** Besarnya kurang/lebih (selalu ≥ 0). */
  amount: number;
  lines: Line[];
  byMonth: { month: string; total: number }[];
  byInstallment: { id: string; name: string; total: number }[];
}

export function shortfall(items: CalcInstallment[], fund: number, asOf: string): Shortfall {
  const lines = items.flatMap((c) => obligationLines(c, asOf));
  const obligation = lines.reduce((s, l) => s + l.amount, 0);
  const diff = fund - obligation;

  const months = new Map<string, number>();
  for (const l of lines) {
    const m = l.due ? l.due.slice(0, 7) : "tanpa";
    months.set(m, (months.get(m) ?? 0) + l.amount);
  }
  const perInst = new Map<string, { name: string; total: number }>();
  for (const l of lines) {
    const cur = perInst.get(l.id) ?? { name: l.name, total: 0 };
    cur.total += l.amount;
    perInst.set(l.id, cur);
  }

  return {
    asOf, obligation, fund, diff,
    verdict: diff < 0 ? "kurang" : diff > 0 ? "lebih" : "pas",
    amount: Math.abs(diff),
    lines,
    byMonth: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, total]) => ({ month, total })),
    byInstallment: [...perInst.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.total - a.total),
  };
}

// ───────────────────────── Setoran ─────────────────────────

export type Period = "hari" | "minggu" | "bulan";
export const PERIOD_DAYS: Record<Period, number> = { hari: 1, minggu: 7, bulan: 30 };

/** Tanggal `date` ditambah k bulan; hari dipertahankan dan dipotong ke akhir bulan bila perlu. */
export function addMonthsToDate(date: string, k: number): string {
  const y = +date.slice(0, 4);
  const m = +date.slice(5, 7);
  const day = +date.slice(8, 10);
  const idx = y * 12 + (m - 1) + k;
  return clampedDate(Math.floor(idx / 12), (idx % 12) + 1, day);
}

/** Tanggal setoran ke-n (n mulai dari 1). Setoran pertama dilakukan pada `start`. */
export function depositDate(start: string, period: Period, n: number): string {
  if (period === "bulan") return addMonthsToDate(start, n - 1);
  const t = Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10)) + (n - 1) * PERIOD_DAYS[period] * 86_400_000;
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Banyaknya setoran yang sudah terjadi sampai `date` (termasuk), bila setoran pertama pada `start`. */
export function depositsBy(start: string, date: string, period: Period): number {
  const days = diffDays(start, date);
  if (days < 0) return 0;
  if (period === "hari") return days + 1;
  if (period === "minggu") return Math.floor(days / 7) + 1;
  let n = 0;
  while (addMonthsToDate(start, n) <= date) n++;
  return n;
}

export interface DepositPlan {
  /** Bila tanggal sudah lewat atau hari ini: seluruh kekurangan harus ditutup sekarang. */
  now: number;
  perDay: number | null;
  perWeek: number | null;
  perMonth: number | null;
}

/** Saran setoran agar kekurangan tertutup pada `asOf`. Setoran dimulai hari ini lalu berulang tiap periode. */
export function suggestDeposits(shortage: number, today: string, asOf: string): DepositPlan | null {
  if (shortage <= 0) return null;
  const plan: DepositPlan = { now: shortage, perDay: null, perWeek: null, perMonth: null };
  if (diffDays(today, asOf) <= 0) return plan;
  plan.perDay = Math.ceil(shortage / depositsBy(today, asOf, "hari"));
  plan.perWeek = Math.ceil(shortage / depositsBy(today, asOf, "minggu"));
  plan.perMonth = Math.ceil(shortage / depositsBy(today, asOf, "bulan"));
  return plan;
}

export interface SufficiencyResult {
  /** Tanggal paling awal setelah mana dana selalu cukup untuk semua kewajiban; null bila tidak ada kewajiban. */
  date: string | null;
  /** Tidak ada kewajiban yang tersisa. */
  none: boolean;
  /** Sudah cukup sejak hari ini. */
  already: boolean;
}

/**
 * Perkiraan tanggal dana cukup bila setiap `period` menyetor `rate` rupiah (mulai hari ini).
 * Kewajiban bertambah tiap tanggal jatuh tempo; hasilnya tanggal paling awal setelah mana dana tidak pernah kurang lagi.
 * Null (date) bila setoran 0 dan dana tidak cukup.
 */
export function fundSufficientDate(
  items: CalcInstallment[], fundNow: number, today: string, rate: number, period: Period,
): SufficiencyResult {
  const all = items.flatMap((c) => obligationLines(c, "9999-12-31"));
  if (all.length === 0) return { date: null, none: true, already: false };
  // Tanggal terakhir saat kewajiban masih bertambah: jatuh tempo tagihan, atau mulai pinjam cicilan fleksibel.
  const dues = [
    ...all.map((l) => l.due),
    ...items.filter((c) => c.row.type === "fleksibel").map((c) => c.row.borrowed_on),
  ].filter((d): d is string => !!d);
  const lastDue = dues.length ? dues.reduce((a, b) => (a > b ? a : b)) : today;
  const end = lastDue > today ? lastDue : today;
  const span = diffDays(today, end);

  const total = (d: string) => items.flatMap((c) => obligationLines(c, d)).reduce((s, l) => s + l.amount, 0);
  const diffAt = (d: string) => fundNow + rate * depositsBy(today, d, period) - total(d);
  const dayAt = (i: number) => depositDate(today, "hari", i + 1);

  // Pindai mundur dari tanggal terakhir untuk mencari hari terakhir yang masih kurang.
  let lastBad = -1;
  for (let i = span; i >= 0; i--) {
    if (diffAt(dayAt(i)) < 0) { lastBad = i; break; }
  }
  if (lastBad < 0) return { date: today, none: false, already: true };
  if (lastBad < span) return { date: dayAt(lastBad + 1), none: false, already: false };

  // Masih kurang di tanggal terakhir: kewajiban sudah tetap, cari setoran ke-n yang menutupnya.
  if (rate <= 0) return { date: null, none: false, already: false };
  const full = total(end);
  const n = Math.max(1, Math.ceil((full - fundNow) / rate));
  const when = depositDate(today, period, n);
  return { date: when > end ? when : dayAt(span + 1), none: false, already: false };
}

/** Akhir bulan dari tanggal "YYYY-MM-DD". */
export function endOfMonth(date: string): string {
  const y = +date.slice(0, 4);
  const m = +date.slice(5, 7);
  return `${y}-${String(m).padStart(2, "0")}-${String(daysInMonth(y, m)).padStart(2, "0")}`;
}

/** Tagihan terdekat yang belum lunas dari semua cicilan (menurut tanggal jatuh tempo). */
export function nearestDue(items: CalcInstallment[], today?: string): Line | null {
  const lines = items.flatMap((c) => obligationLines(c, "9999-12-31", today)).filter((l) => l.due);
  lines.sort((a, b) => a.due!.localeCompare(b.due!));
  return lines[0] ?? null;
}

/** Siapkan data hitung: pembayaran dihitung sampai `asOf` (bila diberi), cicilan arsip dilewati. */
export function toCalcItems(
  insts: (InstallmentRow & { id: string; name: string; archived?: boolean })[],
  payments: { installment_id: string; amount: number; paid_at: string }[],
  asOf?: string,
): CalcInstallment[] {
  const paid = new Map<string, number>();
  for (const p of payments) {
    if (asOf && dayKey(p.paid_at) > asOf) continue;
    paid.set(p.installment_id, (paid.get(p.installment_id) ?? 0) + p.amount);
  }
  return insts.filter((i) => !i.archived).map((i) => ({ id: i.id, name: i.name, row: i, paid: paid.get(i.id) ?? 0 }));
}


// ───────────────────────── Setoran per cicilan ─────────────────────────

export interface InstallmentPlan {
  id: string;
  name: string;
  /** Jatuh tempo tagihan yang dituju; null bila cicilan fleksibel tanpa jatuh tempo. */
  due: string | null;
  /** Yang harus tersedia pada `due`: tagihan terdekat, atau seluruh tunggakan bila sudah ada yang jatuh tempo. */
  amount: number;
  /** Sudah jatuh tempo (atau hari ini): harus dibayar sekarang. */
  overdue: boolean;
  /** Setoran per hari/minggu/bulan agar `amount` terkumpul pada `due`; null bila tanpa jatuh tempo. */
  plan: DepositPlan | null;
}

/**
 * Untuk SETIAP cicilan yang belum lunas: berapa yang perlu disetor per hari, minggu, atau bulan agar tagihan berikutnya
 * terkumpul tepat waktu. Dihitung untuk cicilan itu saja, tanpa mengurangi dana cicilan yang sudah ada.
 */
export function installmentPlans(items: CalcInstallment[], today: string): InstallmentPlan[] {
  const out: InstallmentPlan[] = [];
  for (const c of items) {
    // Denda hanya untuk tagihan yang memang sudah lewat tempo hari ini, bukan untuk tagihan mendatang.
    const lines = obligationLines(c, "9999-12-31", today);
    if (lines.length === 0) continue;
    const dated = lines.filter((l) => l.due).sort((a, b) => a.due!.localeCompare(b.due!));
    if (dated.length === 0) {
      out.push({ id: c.id, name: c.name, due: null, amount: lines.reduce((s, l) => s + l.amount, 0), overdue: false, plan: null });
      continue;
    }
    const late = dated.filter((l) => l.due! <= today);
    if (late.length > 0) {
      const amount = late.reduce((s, l) => s + l.amount, 0);
      out.push({ id: c.id, name: c.name, due: late[0].due, amount, overdue: true, plan: suggestDeposits(amount, today, today) });
    } else {
      const next = dated[0];
      out.push({ id: c.id, name: c.name, due: next.due, amount: next.amount, overdue: false, plan: suggestDeposits(next.amount, today, next.due!) });
    }
  }
  return out.sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
}

// ───────────────────────── Cukup tidaknya alokasi ─────────────────────────

export interface FundingCheck {
  /** Berapa kali setoran terjadi sampai jatuh tempo (setoran pertama hari ini). */
  deposits: number;
  /** Yang terkumpul pada jatuh tempo bila `allocation` disetor tiap periode. */
  covered: number;
  /** Kekurangan pada jatuh tempo; 0 bila cukup. */
  shortfall: number;
  /** Setoran minimal per periode agar `plan.amount` terkumpul tepat waktu. */
  needed: number;
  enough: boolean;
}

/** Jatuh tempo yang dipakai untuk menghitung: yang lebih awal antara jatuh tempo tagihan dan tanggal selesai menyisihkan. */
export function effectiveDue(due: string | null, end: string | null): string | null {
  if (!end) return due;
  if (!due) return end;
  return due < end ? due : end;
}

/**
 * Setoran minimal per periode agar `bill.amount` terkumpul pada `bill.due`, bila menyisihkan mulai `start`
 * (tanggal mulai dan jatuh tempo sama-sama dihitung sebagai hari menyisihkan). 0 bila tanpa jatuh tempo.
 */
export function neededPerPeriod(bill: { amount: number; due: string | null; overdue: boolean }, period: Period, start: string): number {
  if (!bill.due) return 0;
  const deposits = bill.overdue ? 1 : Math.max(1, depositsBy(start, bill.due, period));
  return Math.ceil(bill.amount / deposits);
}

/** Apakah alokasi per periode cukup untuk menutup tagihan terdekat (atau tunggakan) sebuah cicilan. */
export function checkFunding(plan: InstallmentPlan, allocation: number, period: Period, today: string, start: string = today): FundingCheck {
  const deposits = plan.due && !plan.overdue ? Math.max(1, depositsBy(start, plan.due, period)) : 1;
  const a = Math.max(0, Math.floor(allocation));
  const covered = a * deposits;
  const shortfall = Math.max(0, plan.amount - covered);
  return { deposits, covered, shortfall, needed: Math.ceil(plan.amount / deposits), enough: shortfall === 0 };
}
