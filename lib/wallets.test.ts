import { describe, expect, it } from "vitest";
import type { AccountWithBalance } from "./types";
import { checkTransfer, isMissingKind, isRealFlow, splitWallets } from "./wallets";

const acc = (id: string, balance: number, over: Partial<AccountWithBalance> = {}): AccountWithBalance => ({
  id, name: id, kind: "bank", bank_key: null, last4: null, opening_balance: 0, archived: false, balance, ...over,
});

describe("splitWallets", () => {
  it("Total saldo tidak menghitung dana cicilan (contoh: utama 1.000.000 + dana 150.000)", () => {
    const r = splitWallets([acc("utama", 1_000_000), acc("cicilan", 150_000, { is_fund: true })]);
    expect(r.total).toBe(1_000_000);
    expect(r.fundTotal).toBe(150_000);
    expect(r.live).toHaveLength(2);
    expect(r.funds.map((a) => a.id)).toEqual(["cicilan"]);
  });

  it("dompet arsip tidak ikut dihitung", () => {
    const r = splitWallets([acc("a", 500), acc("b", 700, { archived: true }), acc("f", 90, { is_fund: true, archived: true })]);
    expect(r.total).toBe(500);
    expect(r.fundTotal).toBe(0);
  });

  it("tanpa kolom is_fund (SQL belum dijalankan) semua dompet dihitung biasa", () => {
    expect(splitWallets([acc("a", 10), acc("b", 20)]).total).toBe(30);
  });
});

describe("checkTransfer", () => {
  it("menerima transfer yang sah", () => {
    expect(checkTransfer("a", "b", "400000")).toEqual({ ok: true, amount: 400_000 });
  });
  it("menolak asal = tujuan, kosong, nol, dan bukan angka", () => {
    expect(checkTransfer("a", "a", "1000").ok).toBe(false);
    expect(checkTransfer("", "b", "1000").ok).toBe(false);
    expect(checkTransfer("a", "b", "0").ok).toBe(false);
    expect(checkTransfer("a", "b", "-5").ok).toBe(false);
    expect(checkTransfer("a", "b", "12,5").ok).toBe(false);
    expect(checkTransfer("a", "b", "").ok).toBe(false);
  });
});

describe("isRealFlow", () => {
  it("hanya jenis biasa (atau kosong) yang dihitung sebagai pemasukan/pengeluaran", () => {
    expect(isRealFlow({})).toBe(true);
    expect(isRealFlow({ kind: "biasa" })).toBe(true);
    expect(isRealFlow({ kind: "transfer" })).toBe(false);
    expect(isRealFlow({ kind: "setoran" })).toBe(false);
  });
});

describe("isMissingKind", () => {
  it("mengenali galat kolom kind belum ada", () => {
    expect(isMissingKind("column transactions.kind does not exist")).toBe(true);
    expect(isMissingKind("Could not find the 'kind' column of 'transactions' in the schema cache")).toBe(true);
    expect(isMissingKind("permission denied for table transactions")).toBe(false);
    expect(isMissingKind(null)).toBe(false);
  });
});
