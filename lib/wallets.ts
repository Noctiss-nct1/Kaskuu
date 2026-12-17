import type { AccountWithBalance } from "./types";

/**
 * Memisahkan dompet biasa dari dompet "dana cicilan". Total saldo hanya menghitung dompet biasa;
 * dana cicilan ditampilkan terpisah.
 */
export function splitWallets(accounts: AccountWithBalance[]) {
  const live = accounts.filter((a) => !a.archived);
  const regular = live.filter((a) => !a.is_fund);
  const funds = live.filter((a) => a.is_fund);
  return {
    live,
    regular,
    funds,
    total: regular.reduce((s, a) => s + a.balance, 0),
    fundTotal: funds.reduce((s, a) => s + a.balance, 0),
  };
}

export type TransferCheck = { ok: true; amount: number } | { ok: false; error: string };

const MAX_TRANSFER = 9_000_000_000_000;

/** Memeriksa isian transfer antar dompet. Jumlah berupa angka bulat positif (rupiah). */
export function checkTransfer(from: string, to: string, rawAmount: string): TransferCheck {
  if (!from || !to) return { ok: false, error: "Pilih dompet asal dan tujuan." };
  if (from === to) return { ok: false, error: "Dompet asal dan tujuan tidak boleh sama." };
  if (!/^\d{1,13}$/.test(rawAmount)) return { ok: false, error: "Jumlah harus lebih dari 0." };
  const amount = Number(rawAmount);
  if (amount <= 0 || amount > MAX_TRANSFER) return { ok: false, error: "Jumlah harus lebih dari 0." };
  return { ok: true, amount };
}

/** Jenis transaksi yang dihitung sebagai pemasukan/pengeluaran di laporan. */
export const isRealFlow = (t: { kind?: string | null }) => !t.kind || t.kind === "biasa";

/** Galat "kolom kind belum ada": SQL Tahap 2 belum dijalankan di database. */
export function isMissingKind(message: string | undefined | null): boolean {
  return !!message && /\bkind\b|transfer_id/.test(message) && /column|schema cache|does not exist/i.test(message);
}
