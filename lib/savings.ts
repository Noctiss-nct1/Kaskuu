// Target tabungan (fungsi murni, tanpa database). Tanggal berupa teks "YYYY-MM-DD" menurut WITA.

import { suggestDeposits, type DepositPlan } from "./installment-calc";
import { diffDays, isIsoDate, parseRupiah } from "./installments";

export interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  target_date: string;
  /** Uang yang sudah terkumpul sebelum memakai Kaskuu (tidak lewat dompet). */
  start_amount: number;
  /** Awal menabung; dipakai menghitung apakah kemajuan sesuai jalur. */
  start_date: string;
  note: string | null;
}

export type GoalStatus = "tercapai" | "sesuai" | "tertinggal" | "terlewat";

export interface GoalProgress {
  saved: number;
  remaining: number;
  /** 0..100 */
  pct: number;
  achieved: boolean;
  /** Hari menuju tanggal target (negatif bila sudah lewat). */
  daysLeft: number;
  /** Setoran per hari/minggu/bulan agar sisa terkumpul tepat pada tanggal target; null bila sudah tercapai. */
  plan: DepositPlan | null;
  /** Seharusnya sudah terkumpul hari ini bila menabung merata sejak awal. */
  expected: number;
  status: GoalStatus;
}

/** `moved` = total setoran dikurangi total penarikan lewat dompet. */
export function goalProgress(g: SavingsGoal, moved: number, today: string): GoalProgress {
  const saved = g.start_amount + moved;
  const remaining = Math.max(0, g.target_amount - saved);
  const achieved = saved >= g.target_amount;
  const pct = g.target_amount > 0 ? Math.max(0, Math.min(100, Math.floor((saved / g.target_amount) * 100))) : 0;
  const daysLeft = diffDays(today, g.target_date);

  const total = Math.max(1, diffDays(g.start_date, g.target_date));
  const elapsed = Math.max(0, Math.min(total, diffDays(g.start_date, today)));
  const expected = Math.min(g.target_amount, Math.round(g.start_amount + ((g.target_amount - g.start_amount) * elapsed) / total));

  let status: GoalStatus = "sesuai";
  if (achieved) status = "tercapai";
  else if (daysLeft < 0) status = "terlewat";
  else if (saved < expected) status = "tertinggal";

  return { saved, remaining, pct, achieved, daysLeft, plan: achieved ? null : suggestDeposits(remaining, today, g.target_date), expected, status };
}

export interface GoalInput {
  name: string;
  target_amount: string;
  target_date: string;
  start_amount: string;
  note: string;
}

export type GoalCheck =
  | { ok: true; value: { name: string; target_amount: number; target_date: string; start_amount: number; note: string | null } }
  | { ok: false; error: string };

/** Memeriksa isian target tabungan. Pesan galat dalam bahasa Indonesia (diterjemahkan saat ditampilkan). */
export function checkGoal(f: GoalInput, today: string): GoalCheck {
  const name = f.name.trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Isi nama target." };
  if (name.length > 60) return { ok: false, error: "Nama target maksimal 60 karakter." };
  const target = parseRupiah(f.target_amount);
  if (!target) return { ok: false, error: "Jumlah target harus lebih dari 0." };
  if (!isIsoDate(f.target_date)) return { ok: false, error: "Tanggal target tidak valid." };
  if (f.target_date <= today) return { ok: false, error: "Tanggal target harus setelah hari ini." };
  const startRaw = f.start_amount.trim();
  const start = startRaw ? parseRupiah(startRaw, true) : 0;
  if (start === null) return { ok: false, error: "Tabungan awal tidak valid." };
  if (start >= target) return { ok: false, error: "Tabungan awal harus lebih kecil dari target." };
  return { ok: true, value: { name, target_amount: target, target_date: f.target_date, start_amount: start, note: f.note.trim().slice(0, 300) || null } };
}
