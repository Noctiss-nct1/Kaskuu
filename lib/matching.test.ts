import { describe, expect, it } from "vitest";
import { authHeaderOk, decideStatus, dedupKey, isDuplicate, matchCategory, resolveAccount } from "./matching";

const acc = (id: string, bank_key: "bca" | "mandiri" | null, last4: string | null, archived = false) =>
  ({ id, bank_key, last4, archived });

describe("resolveAccount (A5)", () => {
  const list = [acc("a1", "bca", "4821"), acc("a2", "bca", "9999"), acc("a3", "mandiri", null), acc("a4", null, null)];
  it("cocok lewat 4 digit akhir", () => expect(resolveAccount(list, "bca", "4821")).toBe("a1"));
  it("4 digit tak dikenal → null (ditanyakan sekali)", () => expect(resolveAccount(list, "bca", "0000")).toBeNull());
  it("tanpa 4 digit: satu-satunya akun bank itu", () => expect(resolveAccount(list, "mandiri", null)).toBe("a3"));
  it("e-wallet dengan 4 digit sama tidak ikut dicocokkan", () => {
    const withWallet = [{ ...acc("w1", null, "4821"), kind: "ewallet" as const }, { ...acc("b1", "bca", "4821"), kind: "bank" as const }];
    expect(resolveAccount(withWallet, "bca", "4821")).toBe("b1");
    expect(resolveAccount([withWallet[0]], "bca", "4821")).toBeNull();
  });
  it("tanpa 4 digit tapi ada dua akun BCA → ambigu", () => expect(resolveAccount(list, "bca", null)).toBeNull());
  it("akun diarsipkan diabaikan", () => {
    expect(resolveAccount([acc("x", "mandiri", null, true)], "mandiri", null)).toBeNull();
  });
});

describe("matchCategory (A4)", () => {
  const cats = [{ id: "c1", type: "keluar" as const }, { id: "c2", type: "masuk" as const }];
  const rules = [{ pattern: "axis", category_id: "c1" }, { pattern: "axis coffee", category_id: "c2" }];
  it("tanpa merchant → null", () => expect(matchCategory(rules, cats, null, "keluar")).toBeNull());
  it("huruf besar/kecil tak berpengaruh", () => expect(matchCategory(rules, cats, "AXIS", "keluar")).toBe("c1"));
  it("kategori bertipe lain dilewati", () => expect(matchCategory(rules, cats, "Axis Coffee", "keluar")).toBe("c1"));
});

describe("isDuplicate (A3)", () => {
  const base = { amount: 11360, type: "keluar" as const, occurred_at: "2026-12-13T00:01:19.000Z", ref_bank: "R1", bank_key: "bca" };
  const probe = { amount: 11360, type: "keluar" as const, occurredAt: new Date("2026-12-13T00:03:00.000Z"), ref: "R1", bank: "bca" as const };
  it("referensi sama → duplikat", () => expect(isDuplicate(base, probe)).toBe(true));
  it("referensi sama walau waktu jauh → duplikat", () => {
    expect(isDuplicate(base, { ...probe, occurredAt: new Date("2026-12-14T00:00:00Z") })).toBe(true);
  });
  it("referensi berbeda, jumlah sama, waktu dekat → BUKAN duplikat (dua kopi)", () => {
    expect(isDuplicate(base, { ...probe, ref: "R2" })).toBe(false);
  });
  it("tanpa referensi: dalam 5 menit → duplikat", () => {
    expect(isDuplicate({ ...base, ref_bank: null }, { ...probe, ref: null })).toBe(true);
  });
  it("tanpa referensi: lewat 5 menit → bukan duplikat", () => {
    expect(isDuplicate({ ...base, ref_bank: null }, { ...probe, ref: null, occurredAt: new Date("2026-12-13T00:10:00Z") })).toBe(false);
  });
  it("jumlah atau tipe berbeda → bukan duplikat", () => {
    expect(isDuplicate(base, { ...probe, amount: 1 })).toBe(false);
    expect(isDuplicate(base, { ...probe, type: "masuk" })).toBe(false);
  });
  it("dedupKey hanya ada bila ada referensi", () => {
    expect(dedupKey({ bank: "bca", amount: 5, ref: "R1" })).toBe("bca|5|R1");
    expect(dedupKey({ bank: "bca", amount: 5, ref: null })).toBeNull();
  });
});

describe("decideStatus (A2)", () => {
  const ok = { confidence: 0.95, type: "keluar" as const, accountId: "a1", template: "bca-qris" };
  it("keyakinan tinggi + akun jelas → tercatat", () => expect(decideStatus(ok)).toBe("tercatat"));
  it("tepat 0,9 → tercatat", () => expect(decideStatus({ ...ok, confidence: 0.9 })).toBe("tercatat"));
  it("di bawah 0,9 → ditinjau", () => expect(decideStatus({ ...ok, confidence: 0.89 })).toBe("perlu_ditinjau"));
  it("uang masuk selalu ditinjau", () => expect(decideStatus({ ...ok, type: "masuk" })).toBe("perlu_ditinjau"));
  it("akun belum jelas → ditinjau", () => expect(decideStatus({ ...ok, accountId: null })).toBe("perlu_ditinjau"));
  it("parser generik → ditinjau", () => expect(decideStatus({ ...ok, template: "generik" })).toBe("perlu_ditinjau"));
});

describe("authHeaderOk", () => {
  it("tanpa header → lolos", () => expect(authHeaderOk(undefined)).toBe(true));
  it("dkim=pass → lolos", () => expect(authHeaderOk("mx; dkim=pass header.d=bca.co.id; spf=fail")).toBe(true));
  it("dkim=fail → ditolak", () => expect(authHeaderOk("mx; dkim=fail; spf=pass")).toBe(false));
  it("dmarc=fail → ditolak", () => expect(authHeaderOk("mx; dkim=pass; dmarc=fail")).toBe(false));
});
