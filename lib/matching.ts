// Logika murni untuk otomasi: pencocokan akun (A5), kategori (A4), deduplikasi (A3), keputusan status (A2).

import type { BankKey } from "./banks";
import type { Account, Category, Rule, TxnType } from "./types";

export const AUTO_THRESHOLD = 0.9;
export const DEDUP_WINDOW_MS = 5 * 60 * 1000;

/**
 * Cocokkan transaksi ke akun lewat bank pengirim dan 4 digit akhir rekening (bukan nama di sapaan email).
 * null bila tidak ada atau ambigu → pengguna memilih sekali saat meninjau.
 */
export function resolveAccount(
  accounts: (Pick<Account, "id" | "bank_key" | "last4" | "archived"> & { kind?: Account["kind"] })[],
  bank: BankKey | null,
  last4: string | null,
): string | null {
  // E-wallet punya 4 digit akhir nomor HP; itu bukan nomor rekening, jadi jangan ikut dicocokkan.
  const live = accounts.filter((a) => !a.archived && (!a.kind || a.kind === "bank"));
  if (last4) {
    const m = live.filter((a) => a.last4 === last4 && (!bank || !a.bank_key || a.bank_key === bank));
    return m.length === 1 ? m[0].id : null;
  }
  if (bank) {
    const m = live.filter((a) => a.bank_key === bank);
    return m.length === 1 ? m[0].id : null;
  }
  return null;
}

/** Kategori dari aturan merchant → kategori. Pola terpanjang menang; kategori harus bertipe sama. */
export function matchCategory(
  rules: Pick<Rule, "pattern" | "category_id">[],
  categories: Pick<Category, "id" | "type">[],
  merchant: string | null,
  type: TxnType,
): string | null {
  if (!merchant) return null;
  const m = merchant.toLowerCase();
  const typeOf = new Map(categories.map((c) => [c.id, c.type]));
  const hit = [...rules]
    .sort((a, b) => b.pattern.length - a.pattern.length)
    .find((r) => r.pattern && m.includes(r.pattern.toLowerCase()) && typeOf.get(r.category_id) === type);
  return hit?.category_id ?? null;
}

export interface DupCandidate {
  amount: number;
  type: TxnType;
  occurred_at: string;
  ref_bank: string | null;
  bank_key: string | null;
}

export interface DupProbe {
  amount: number;
  type: TxnType;
  occurredAt: Date;
  ref: string | null;
  bank: BankKey | null;
}

/**
 * Kunci: jumlah sama + (nomor referensi sama) atau (waktu dalam jendela 5 menit bila salah satunya tak punya referensi).
 * Dua pembelian berjumlah sama dengan referensi berbeda BUKAN duplikat.
 */
export function isDuplicate(c: DupCandidate, p: DupProbe): boolean {
  if (c.amount !== p.amount || c.type !== p.type) return false;
  if (c.ref_bank && p.ref) return c.ref_bank === p.ref;
  const dt = Math.abs(new Date(c.occurred_at).getTime() - p.occurredAt.getTime());
  if (dt > DEDUP_WINDOW_MS) return false;
  return !c.bank_key || !p.bank || c.bank_key === p.bank;
}

export function dedupKey(p: Pick<DupProbe, "bank" | "amount" | "ref">): string | null {
  return p.ref ? `${p.bank ?? "x"}|${p.amount}|${p.ref}` : null;
}

/**
 * Tercatat langsung hanya bila: keyakinan ≥ 0,9, uang keluar (template uang masuk belum ada contoh asli,
 * jadi selalu ditinjau), akun sudah jelas, dan berasal dari template bank (bukan teks bebas).
 */
export function decideStatus(p: {
  confidence: number; type: TxnType; accountId: string | null; template: string;
}): "tercatat" | "perlu_ditinjau" {
  return p.confidence >= AUTO_THRESHOLD && p.type === "keluar" && !!p.accountId && p.template !== "generik"
    ? "tercatat"
    : "perlu_ditinjau";
}

/** Lolos bila tidak ada hasil pemeriksaan, atau DKIM lulus dan DMARC tidak gagal. */
export function authHeaderOk(h: string | null | undefined): boolean {
  if (!h || !h.trim()) return true;
  return /\bdkim=pass\b/i.test(h) && !/\bdmarc=fail\b/i.test(h);
}
