import { describe, expect, it } from "vitest";
import {
  buildBills, clampedDate, daysInMonth, diffDays, isIsoDate, monthlyDueDates, parseInstallment, parseRupiah,
  summarizeFlex, summarizeMonthly,
} from "./installments";

describe("tanggal", () => {
  it("jumlah hari per bulan, termasuk tahun kabisat", () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
  it("tanggal 31 dipotong ke akhir bulan", () => {
    expect(clampedDate(2026, 2, 31)).toBe("2026-02-28");
    expect(clampedDate(2028, 2, 31)).toBe("2028-02-29");
    expect(clampedDate(2026, 4, 31)).toBe("2026-04-30");
  });
  it("isIsoDate menolak tanggal yang tidak ada", () => {
    expect(isIsoDate("2026-12-16")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("16-12-2026")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
  it("diffDays", () => {
    expect(diffDays("2026-12-15", "2026-12-25")).toBe(10);
    expect(diffDays("2028-02-28", "2028-03-01")).toBe(2);
  });
});

describe("monthlyDueDates", () => {
  it("tagihan pertama = tanggal jatuh tempo pertama pada/setelah tanggal mulai", () => {
    expect(monthlyDueDates("2026-12-01", 25, 3)).toEqual(["2026-12-25", "2027-01-25", "2027-02-25"]);
    expect(monthlyDueDates("2026-12-26", 25, 2)).toEqual(["2027-01-25", "2027-02-25"]);
    expect(monthlyDueDates("2026-12-25", 25, 1)).toEqual(["2026-12-25"]);
  });
  it("tanggal 31 mengikuti akhir bulan, kembali ke 31 bila bulan cukup panjang", () => {
    expect(monthlyDueDates("2027-01-01", 31, 4)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(monthlyDueDates("2028-01-15", 30, 3)).toEqual(["2028-01-30", "2028-02-29", "2028-03-30"]);
  });
  it("melewati pergantian tahun", () => {
    expect(monthlyDueDates("2026-11-10", 5, 3)).toEqual(["2026-12-05", "2027-01-05", "2027-02-05"]);
  });
});

describe("buildBills", () => {
  const t = { amount: 500_000, dueDay: 25, start: "2026-12-01", tenor: 3 };
  it("belum bayar: status mengikuti tanggal hari ini", () => {
    expect(buildBills(t, 0, "2026-12-16")[0].status).toBe("belum");
    expect(buildBills(t, 0, "2026-12-25")[0].status).toBe("jatuh_tempo");
    expect(buildBills(t, 0, "2026-12-26")[0].status).toBe("terlambat");
  });
  it("pembayaran dialokasikan ke tagihan terlama, termasuk bayar sebagian", () => {
    const b = buildBills(t, 700_000, "2026-12-16");
    expect(b.map((x) => x.paid)).toEqual([500_000, 200_000, 0]);
    expect(b.map((x) => x.remaining)).toEqual([0, 300_000, 500_000]);
    expect(b[0].status).toBe("lunas");
    expect(b[1].status).toBe("belum");
  });
  it("denda hanya pada tagihan terlambat yang belum lunas", () => {
    const withFee = { ...t, lateFee: 25_000 };
    const late = buildBills(withFee, 0, "2027-01-30");
    expect(late[0]).toMatchObject({ amount: 525_000, remaining: 525_000, status: "terlambat" });
    expect(late[1]).toMatchObject({ amount: 525_000, status: "terlambat" });
    expect(late[2]).toMatchObject({ amount: 500_000, status: "belum" });
    // dibayar penuh sebelum jatuh tempo: tidak ada denda
    expect(buildBills(withFee, 500_000, "2027-01-30")[0]).toMatchObject({ amount: 500_000, remaining: 0, status: "lunas" });
  });
});

describe("summarizeMonthly", () => {
  it("menghitung sisa, progres, dan tagihan berikutnya", () => {
    const s = summarizeMonthly({ amount: 500_000, dueDay: 25, start: "2026-12-01", tenor: 4 }, 600_000, "2026-12-30");
    expect(s.total).toBe(2_000_000);
    expect(s.paid).toBe(600_000);
    expect(s.remaining).toBe(1_400_000);
    expect(s.progress).toBeCloseTo(0.3);
    expect(s.next).toEqual({ due: "2027-01-25", amount: 400_000 });
    expect(s.status).toBe("belum");
  });
  it("lunas bila semua tagihan terbayar", () => {
    const s = summarizeMonthly({ amount: 100_000, dueDay: 5, start: "2026-12-01", tenor: 2 }, 250_000, "2027-03-01");
    expect(s.status).toBe("lunas");
    expect(s.remaining).toBe(0);
    expect(s.next).toBeNull();
    expect(s.paid).toBe(200_000);
    expect(s.progress).toBe(1);
  });
  it("terlambat menghitung jumlah tagihan lewat tempo", () => {
    const s = summarizeMonthly({ amount: 100_000, dueDay: 5, start: "2026-10-01", tenor: 4 }, 100_000, "2026-12-20");
    expect(s.overdueCount).toBe(2);
    expect(s.status).toBe("terlambat");
  });
});

describe("summarizeFlex", () => {
  it("pembayaran mengurangi sisa utang", () => {
    const s = summarizeFlex({ totalDebt: 1_000_000 }, 300_000, "2026-12-16");
    expect(s.remaining).toBe(700_000);
    expect(s.status).toBe("belum");
    expect(s.next).toEqual({ due: null, amount: 700_000 });
  });
  it("status mengikuti jatuh tempo bila diisi", () => {
    const t = { totalDebt: 1_000_000, dueOn: "2026-12-20" };
    expect(summarizeFlex(t, 0, "2026-12-19").status).toBe("belum");
    expect(summarizeFlex(t, 0, "2026-12-20").status).toBe("jatuh_tempo");
    expect(summarizeFlex(t, 0, "2026-12-21").status).toBe("terlambat");
    expect(summarizeFlex(t, 1_000_000, "2026-12-21").status).toBe("lunas");
  });
});

describe("parse", () => {
  it("parseRupiah", () => {
    expect(parseRupiah("1.500.000")).toBe(1_500_000);
    expect(parseRupiah("0")).toBeNull();
    expect(parseRupiah("0", true)).toBe(0);
    expect(parseRupiah("12a")).toBeNull();
    expect(parseRupiah("")).toBeNull();
  });
  const monthly = { type: "bulanan", name: "SPayLater", monthly_amount: "500000", due_day: "25", start_date: "2026-12-01", tenor: "6" };
  it("bulanan sah", () => {
    const r = parseInstallment(monthly);
    expect(r.ok && r.value).toMatchObject({ type: "bulanan", monthly_amount: 500_000, due_day: 25, tenor: 6, late_fee: 0 });
  });
  it("bulanan: menolak isian yang salah", () => {
    expect(parseInstallment({ ...monthly, name: " " }).ok).toBe(false);
    expect(parseInstallment({ ...monthly, monthly_amount: "0" }).ok).toBe(false);
    expect(parseInstallment({ ...monthly, due_day: "32" }).ok).toBe(false);
    expect(parseInstallment({ ...monthly, due_day: "0" }).ok).toBe(false);
    expect(parseInstallment({ ...monthly, start_date: "2026-02-30" }).ok).toBe(false);
    expect(parseInstallment({ ...monthly, tenor: "0" }).ok).toBe(false);
    expect(parseInstallment({ ...monthly, tenor: "361" }).ok).toBe(false);
    expect(parseInstallment({ ...monthly, late_fee: "abc" }).ok).toBe(false);
  });
  it("fleksibel: tanggal mulai dan jatuh tempo boleh kosong, tapi urutannya harus benar", () => {
    const flex = { type: "fleksibel", name: "Pinjaman teman", total_debt: "1000000" };
    expect(parseInstallment(flex).ok).toBe(true);
    expect(parseInstallment({ ...flex, borrowed_on: "2026-12-01", due_on: "2027-01-01" }).ok).toBe(true);
    expect(parseInstallment({ ...flex, borrowed_on: "2026-12-10", due_on: "2026-12-01" }).ok).toBe(false);
    expect(parseInstallment({ ...flex, due_on: "bukan" }).ok).toBe(false);
    expect(parseInstallment({ ...flex, total_debt: "0" }).ok).toBe(false);
  });
  it("jenis tidak dikenal ditolak", () => {
    expect(parseInstallment({ type: "x", name: "a" }).ok).toBe(false);
  });
});

import { filterProviders, initials, isSafeLogoData, PROVIDERS, sortByRecent } from "./providers";

describe("penyedia", () => {
  it("daftar bawaan lengkap dan kuncinya unik", () => {
    expect(new Set(PROVIDERS.map((p) => p.key)).size).toBe(PROVIDERS.length);
    for (const nama of ["SPinjam", "Kredivo", "Home Credit", "KreditPintar", "Akulaku", "Atome"]) {
      expect(PROVIDERS.some((p) => p.label === nama)).toBe(true);
    }
  });
  it("yang terakhir dipakai muncul paling atas, sisanya tetap berurutan", () => {
    const s = sortByRecent(PROVIDERS, ["atome", "kredivo"]).map((p) => p.key);
    expect(s.slice(0, 2)).toEqual(["atome", "kredivo"]);
    expect(s[2]).toBe("shopeepay");
  });
  it("pencarian tidak peduli huruf besar/kecil", () => {
    expect(filterProviders(PROVIDERS, "KREDI").map((p) => p.key)).toEqual(["kredivo", "kreditpintar", "kartukredit"]);
    expect(filterProviders(PROVIDERS, "")).toHaveLength(PROVIDERS.length);
  });
  it("huruf avatar", () => {
    expect(initials("Traveloka PayLater")).toBe("TP");
    expect(initials("Atome")).toBe("AT");
    expect(initials("  ")).toBe("?");
  });
  it("logo kustom hanya data URL gambar kecil", () => {
    expect(isSafeLogoData("data:image/png;base64,AAAA")).toBe(true);
    expect(isSafeLogoData("data:image/svg+xml;base64,AAAA")).toBe(false);
    expect(isSafeLogoData("https://x.test/a.png")).toBe(false);
    expect(isSafeLogoData("data:image/png;base64," + "A".repeat(61_000))).toBe(false);
  });
});
