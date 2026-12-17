// Logika cicilan (fungsi murni, tanpa database). Semua tanggal berupa teks "YYYY-MM-DD" menurut WITA.

export type InstType = "bulanan" | "fleksibel";
export type Status = "belum" | "jatuh_tempo" | "lunas" | "terlambat";

export const STATUS_LABEL: Record<Status, string> = {
  belum: "Belum jatuh tempo",
  jatuh_tempo: "Jatuh tempo",
  lunas: "Lunas",
  terlambat: "Terlambat",
};

const p2 = (n: number) => String(n).padStart(2, "0");

// ───────────────────────── Tanggal ─────────────────────────

/** Apakah teks adalah tanggal kalender yang nyata ("2026-02-30" bukan). */
export function isIsoDate(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

/** Tanggal `day` di bulan (y, m); bila bulan itu lebih pendek, dipakai hari terakhir bulan itu. */
export function clampedDate(y: number, m: number, day: number): string {
  return `${y}-${p2(m)}-${p2(Math.min(day, daysInMonth(y, m)))}`;
}

/** Selisih hari kalender (b − a). */
export function diffDays(a: string, b: string): number {
  const t = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(b) - t(a)) / 86_400_000);
}

/** Tanggal jatuh tempo tiap bulan. Tagihan pertama = tanggal `dueDay` pertama pada atau setelah `start`. */
export function monthlyDueDates(start: string, dueDay: number, tenor: number): string[] {
  const y0 = +start.slice(0, 4);
  const m0 = +start.slice(5, 7);
  let idx = y0 * 12 + (m0 - 1);
  if (clampedDate(y0, m0, dueDay) < start) idx += 1;
  const out: string[] = [];
  for (let i = 0; i < tenor; i++) {
    const k = idx + i;
    out.push(clampedDate(Math.floor(k / 12), (k % 12) + 1, dueDay));
  }
  return out;
}

// ───────────────────────── Jadwal & status ─────────────────────────

export interface MonthlyTerms {
  amount: number;
  dueDay: number;
  start: string;
  tenor: number;
  /** Denda yang ditambahkan ke tagihan yang terlambat dan belum dibayar penuh. */
  lateFee?: number;
}

export interface Bill {
  n: number;
  due: string;
  /** Jumlah yang ditagih (termasuk denda bila terlambat). */
  amount: number;
  paid: number;
  remaining: number;
  status: Status;
}

export function statusOf(due: string, remaining: number, today: string): Status {
  if (remaining <= 0) return "lunas";
  if (due < today) return "terlambat";
  if (due === today) return "jatuh_tempo";
  return "belum";
}

/**
 * Jadwal tagihan bulanan. Total pembayaran dialokasikan ke tagihan terlama lebih dulu, sehingga bayar sebagian
 * atau bayar lebih awal tetap tercatat rapi. Denda hanya muncul pada tagihan yang sudah lewat tempo dan belum lunas.
 */
export function buildBills(t: MonthlyTerms, paidTotal: number, today: string): Bill[] {
  let pool = Math.max(0, paidTotal);
  return monthlyDueDates(t.start, t.dueDay, t.tenor).map((due, i) => {
    const base = Math.min(pool, t.amount);
    pool -= base;
    const unpaidBase = base < t.amount;
    const fee = unpaidBase && due < today ? (t.lateFee ?? 0) : 0;
    const amount = t.amount + fee;
    const remaining = amount - base;
    return { n: i + 1, due, amount, paid: base, remaining, status: statusOf(due, remaining, today) };
  });
}

export interface FlexTerms {
  totalDebt: number;
  borrowedOn?: string | null;
  dueOn?: string | null;
}

export interface Summary {
  type: InstType;
  /** Total yang harus dibayar (bulanan: nominal × tenor; fleksibel: total utang). */
  total: number;
  paid: number;
  remaining: number;
  /** 0..1 */
  progress: number;
  status: Status;
  /** Tagihan berikutnya yang belum lunas, bila ada. */
  next: { due: string | null; amount: number } | null;
  overdueCount: number;
  bills?: Bill[];
}

export function summarizeMonthly(t: MonthlyTerms, paidTotal: number, today: string): Summary {
  const bills = buildBills(t, paidTotal, today);
  const total = t.amount * t.tenor;
  const paid = Math.min(Math.max(0, paidTotal), total);
  const open = bills.filter((b) => b.remaining > 0);
  const next = open[0];
  return {
    type: "bulanan",
    total,
    paid,
    remaining: open.reduce((s, b) => s + b.remaining, 0),
    progress: total > 0 ? paid / total : 0,
    status: next ? next.status : "lunas",
    next: next ? { due: next.due, amount: next.remaining } : null,
    overdueCount: bills.filter((b) => b.status === "terlambat").length,
    bills,
  };
}

export function summarizeFlex(t: FlexTerms, paidTotal: number, today: string): Summary {
  const paid = Math.min(Math.max(0, paidTotal), t.totalDebt);
  const remaining = t.totalDebt - paid;
  const due = t.dueOn ?? null;
  const status: Status = remaining <= 0 ? "lunas" : due ? statusOf(due, remaining, today) : "belum";
  return {
    type: "fleksibel",
    total: t.totalDebt,
    paid,
    remaining,
    progress: t.totalDebt > 0 ? paid / t.totalDebt : 0,
    status,
    next: remaining > 0 ? { due, amount: remaining } : null,
    overdueCount: status === "terlambat" ? 1 : 0,
  };
}

export interface InstallmentRow {
  type: InstType;
  monthly_amount: number | null;
  due_day: number | null;
  start_date: string | null;
  tenor: number | null;
  late_fee: number | null;
  total_debt: number | null;
  borrowed_on: string | null;
  due_on: string | null;
}

export function summarize(i: InstallmentRow, paidTotal: number, today: string): Summary {
  if (i.type === "bulanan") {
    return summarizeMonthly(
      { amount: Number(i.monthly_amount), dueDay: Number(i.due_day), start: i.start_date!, tenor: Number(i.tenor), lateFee: Number(i.late_fee ?? 0) },
      paidTotal, today,
    );
  }
  return summarizeFlex({ totalDebt: Number(i.total_debt), borrowedOn: i.borrowed_on, dueOn: i.due_on }, paidTotal, today);
}

// ───────────────────────── Validasi isian ─────────────────────────

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const MAX_AMOUNT = 9_000_000_000_000;

/** Angka rupiah bulat positif dari teks (titik pemisah ribuan diizinkan). null bila tidak valid. */
export function parseRupiah(s: string, allowZero = false): number | null {
  const t = s.replace(/[.\s]/g, "");
  if (!/^\d{1,13}$/.test(t)) return null;
  const n = Number(t);
  if (n > MAX_AMOUNT) return null;
  return n > 0 || (allowZero && n === 0) ? n : null;
}

export interface InstallmentInput {
  type: InstType;
  name: string;
  monthly_amount: number | null;
  due_day: number | null;
  start_date: string | null;
  tenor: number | null;
  late_fee: number;
  total_debt: number | null;
  borrowed_on: string | null;
  due_on: string | null;
  note: string | null;
}

export function parseInstallment(f: Record<string, string>): Parsed<InstallmentInput> {
  const name = (f.name ?? "").trim().slice(0, 60);
  if (!name) return { ok: false, error: "Nama cicilan wajib diisi." };
  const note = (f.note ?? "").trim().slice(0, 300) || null;
  const base = { name, note, monthly_amount: null, due_day: null, start_date: null, tenor: null, late_fee: 0, total_debt: null, borrowed_on: null, due_on: null };

  if (f.type === "bulanan") {
    const amount = parseRupiah(f.monthly_amount ?? "");
    if (!amount) return { ok: false, error: "Nominal cicilan per bulan harus lebih dari 0." };
    const dueDay = Number(f.due_day);
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return { ok: false, error: "Tanggal jatuh tempo harus antara 1 dan 31." };
    if (!isIsoDate(f.start_date)) return { ok: false, error: "Tanggal mulai tidak valid." };
    const tenor = Number(f.tenor);
    if (!Number.isInteger(tenor) || tenor < 1 || tenor > 360) return { ok: false, error: "Tenor harus 1 sampai 360 bulan." };
    const lateFee = (f.late_fee ?? "").trim() ? parseRupiah(f.late_fee, true) : 0;
    if (lateFee === null) return { ok: false, error: "Denda keterlambatan tidak valid." };
    return { ok: true, value: { ...base, type: "bulanan", monthly_amount: amount, due_day: dueDay, start_date: f.start_date, tenor, late_fee: lateFee } };
  }

  if (f.type === "fleksibel") {
    const debt = parseRupiah(f.total_debt ?? "");
    if (!debt) return { ok: false, error: "Sisa utang harus lebih dari 0." };
    const borrowed = (f.borrowed_on ?? "").trim();
    const due = (f.due_on ?? "").trim();
    if (borrowed && !isIsoDate(borrowed)) return { ok: false, error: "Tanggal mulai pinjam tidak valid." };
    if (due && !isIsoDate(due)) return { ok: false, error: "Tanggal jatuh tempo tidak valid." };
    if (borrowed && due && due < borrowed) return { ok: false, error: "Jatuh tempo tidak boleh sebelum tanggal mulai pinjam." };
    return { ok: true, value: { ...base, type: "fleksibel", total_debt: debt, borrowed_on: borrowed || null, due_on: due || null } };
  }

  return { ok: false, error: "Pilih jenis cicilan: bulanan atau fleksibel." };
}
