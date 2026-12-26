import { describe, expect, it } from "vitest";
import {
  addMonthsToDate, depositDate, depositsBy, endOfMonth, fundSufficientDate, nearestDue, obligationLines, shortfall,
  suggestDeposits, installmentPlans, checkFunding, neededPerPeriod, effectiveDue, type CalcInstallment, type InstallmentPlan,
} from "./installment-calc";
import type { InstallmentRow } from "./installments";

const monthly = (over: Partial<InstallmentRow> = {}): InstallmentRow => ({
  type: "bulanan", monthly_amount: 500_000, due_day: 25, start_date: "2026-12-01", tenor: 1, late_fee: 0,
  total_debt: null, borrowed_on: null, due_on: null, ...over,
});
const flex = (over: Partial<InstallmentRow> = {}): InstallmentRow => ({
  type: "fleksibel", monthly_amount: null, due_day: null, start_date: null, tenor: null, late_fee: 0,
  total_debt: 1_000_000, borrowed_on: null, due_on: null, ...over,
});
const ci = (id: string, row: InstallmentRow, paid = 0): CalcInstallment => ({ id, name: id, row, paid });

describe("shortfall: contoh dari spesifikasi", () => {
  const items = [ci("a", monthly())];
  it("tagihan 500.000 tanggal 25, dana 150.000, per 25 Des 2026 → Kurang 350.000", () => {
    const r = shortfall(items, 150_000, "2026-12-25");
    expect(r.obligation).toBe(500_000);
    expect(r.verdict).toBe("kurang");
    expect(r.amount).toBe(350_000);
  });
  it("setelah setor 400.000 → Lebih 50.000", () => {
    const r = shortfall(items, 550_000, "2026-12-25");
    expect(r.verdict).toBe("lebih");
    expect(r.amount).toBe(50_000);
  });
  it("dana tepat sama → Pas", () => {
    expect(shortfall(items, 500_000, "2026-12-25").verdict).toBe("pas");
  });
  it("sebelum jatuh tempo belum ada kewajiban", () => {
    const r = shortfall(items, 150_000, "2026-12-24");
    expect(r.obligation).toBe(0);
    expect(r.verdict).toBe("lebih");
  });
});

describe("kewajiban per tanggal", () => {
  it("bulanan: hanya tagihan yang jatuh tempo sampai tanggal itu, dengan sisa setelah pembayaran", () => {
    const c = ci("a", monthly({ tenor: 3 }), 700_000); // tagihan 1 lunas, tagihan 2 tersisa 300.000
    expect(obligationLines(c, "2026-12-31").map((l) => l.amount)).toEqual([]);
    expect(obligationLines(c, "2027-01-25").map((l) => [l.due, l.amount])).toEqual([["2027-01-25", 300_000]]);
    expect(obligationLines(c, "2027-02-25").map((l) => l.amount)).toEqual([300_000, 500_000]);
  });
  it("akhir bulan dan tahun kabisat", () => {
    const c = ci("a", monthly({ due_day: 31, start_date: "2028-01-01", tenor: 3 }));
    expect(obligationLines(c, "2028-02-29").map((l) => l.due)).toEqual(["2028-01-31", "2028-02-29"]);
    expect(obligationLines(c, "2028-02-28").map((l) => l.due)).toEqual(["2028-01-31"]);
  });
  it("fleksibel tanpa jatuh tempo: seluruh sisa utang; dengan jatuh tempo: mulai tanggal itu", () => {
    expect(obligationLines(ci("f", flex(), 300_000), "2026-12-17")[0].amount).toBe(700_000);
    const withDue = ci("f", flex({ due_on: "2027-01-10" }));
    expect(obligationLines(withDue, "2027-01-09")).toEqual([]);
    expect(obligationLines(withDue, "2027-01-10")[0].amount).toBe(1_000_000);
    expect(obligationLines(ci("f", flex({ borrowed_on: "2027-03-01" })), "2027-02-28")).toEqual([]);
    expect(obligationLines(ci("f", flex(), 1_000_000), "2027-02-28")).toEqual([]);
  });
  it("denda ikut dihitung pada tagihan yang sudah lewat", () => {
    const c = ci("a", monthly({ late_fee: 25_000 }));
    expect(shortfall([c], 0, "2026-12-25").obligation).toBe(500_000);
    expect(shortfall([c], 0, "2026-12-26").obligation).toBe(525_000);
  });
});

describe("rincian", () => {
  it("per bulan dan per cicilan", () => {
    const r = shortfall([ci("a", monthly({ tenor: 3 })), ci("f", flex({ due_on: "2027-01-10" }))], 0, "2027-02-28");
    expect(r.byMonth).toEqual([
      { month: "2026-12", total: 500_000 }, { month: "2027-01", total: 1_500_000 }, { month: "2027-02", total: 500_000 },
    ]);
    expect(r.byInstallment).toEqual([{ id: "a", name: "a", total: 1_500_000 }, { id: "f", name: "f", total: 1_000_000 }]);
  });
});

describe("saran setoran", () => {
  it("tanpa kekurangan tidak ada saran", () => {
    expect(suggestDeposits(0, "2026-12-17", "2026-12-25")).toBeNull();
  });
  it("kekurangan 350.000, 8 hari lagi (setoran dimulai hari ini)", () => {
    const p = suggestDeposits(350_000, "2026-12-17", "2026-12-25")!;
    expect(p.perDay).toBe(Math.ceil(350_000 / 9));   // 17..25 = 9 hari
    expect(p.perWeek).toBe(Math.ceil(350_000 / 2));  // setoran tgl 17 dan 24
    expect(p.perMonth).toBe(350_000);                // hanya tgl 17
  });
  it("tanggal hari ini atau lewat: tutup sekarang", () => {
    expect(suggestDeposits(100_000, "2026-12-17", "2026-12-17")).toEqual({ now: 100_000, perDay: null, perWeek: null, perMonth: null });
  });
  it("pembulatan ke atas", () => {
    expect(suggestDeposits(10, "2026-12-17", "2026-12-19")!.perDay).toBe(4); // 3 hari → ceil(10/3)
  });
});

describe("tanggal setoran", () => {
  it("jumlah setoran harian, mingguan, bulanan", () => {
    expect(depositsBy("2026-12-17", "2026-12-17", "hari")).toBe(1);
    expect(depositsBy("2026-12-17", "2026-12-31", "minggu")).toBe(3);
    expect(depositsBy("2026-01-31", "2026-03-31", "bulan")).toBe(3);
    expect(depositsBy("2026-12-17", "2026-12-10", "hari")).toBe(0);
  });
  it("tanggal setoran ke-n", () => {
    expect(depositDate("2026-12-17", "hari", 1)).toBe("2026-12-17");
    expect(depositDate("2026-12-17", "minggu", 3)).toBe("2012-12-31".replace("2012", "2026"));
    expect(depositDate("2026-12-17", "bulan", 3)).toBe("2027-02-17");
    expect(addMonthsToDate("2026-01-31", 1)).toBe("2026-02-28");
  });
});

describe("fundSufficientDate", () => {
  const items = [ci("a", monthly({ tenor: 2 }))]; // 500.000 tgl 25 Des dan 25 Jan
  const today = "2026-12-17";
  it("tanpa kewajiban", () => {
    expect(fundSufficientDate([], 0, today, 0, "hari").none).toBe(true);
  });
  it("dana sudah cukup untuk semuanya", () => {
    expect(fundSufficientDate(items, 1_000_000, today, 0, "hari")).toEqual({ date: today, none: false, already: true });
  });
  it("setoran harian 50.000 dari dana 150.000 sudah cukup sepanjang waktu", () => {
    // tgl 25 Des: 150k + 9×50k = 600k ≥ 500k; tgl 25 Jan: 150k + 40×50k ≥ 1.000.000
    expect(fundSufficientDate(items, 150_000, today, 50_000, "hari")).toEqual({ date: today, none: false, already: true });
  });
  it("setoran harian 20.000: kurang di tengah jalan, cukup mulai 28 Jan 2027 (hitungan manual)", () => {
    // kewajiban akhir 1.000.000 → butuh ceil((1.000.000 − 150.000) / 20.000) = 43 setoran → setoran ke-43 jatuh pada 17 Des + 42 hari
    const r = fundSufficientDate(items, 150_000, today, 20_000, "hari");
    expect(r).toEqual({ date: "2027-01-28", none: false, already: false });
    // dan setelah tanggal itu dana memang tidak pernah kurang
    for (const day of ["2027-01-28", "2027-02-15"]) {
      expect(shortfall(items, 150_000 + 20_000 * depositsBy(today, day, "hari"), day).diff).toBeGreaterThanOrEqual(0);
    }
    expect(shortfall(items, 150_000 + 20_000 * depositsBy(today, "2027-01-27", "hari"), "2027-01-27").diff).toBeLessThan(0);
  });
  it("kurang hanya sementara: hasilnya hari setelah hari terakhir yang masih kurang", () => {
    // setoran mingguan 200.000 mulai 17 Des: 17→200k, 24→400k, 31→600k. Tgl 25–30 Des (butuh 500k) kurang, 31 Des cukup.
    // Setelah itu 25 Jan (butuh 1jt) sudah 6 setoran = 1,2jt, jadi tidak kurang lagi.
    expect(fundSufficientDate(items, 0, today, 200_000, "minggu")).toEqual({ date: "2026-12-31", none: false, already: false });
  });
  it("setoran 0 dan dana kurang: tidak ada tanggal", () => {
    expect(fundSufficientDate(items, 100_000, today, 0, "bulan").date).toBeNull();
  });
  it("nilai setoran besar langsung mencukupi sejak setoran pertama (hari ini)", () => {
    const r = fundSufficientDate(items, 0, today, 2_000_000, "bulan");
    expect(r.date).toBe(today);
  });
});

describe("pembantu", () => {
  it("endOfMonth", () => {
    expect(endOfMonth("2026-12-17")).toBe("2026-12-31");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
  });
  it("nearestDue memilih tagihan terdekat yang belum lunas", () => {
    const near = nearestDue([ci("a", monthly({ due_day: 28 })), ci("b", monthly({ due_day: 20 })), ci("c", monthly({ due_day: 5 }), 500_000)]);
    expect(near).toMatchObject({ id: "b", due: "2026-12-20" });
    expect(nearestDue([])).toBeNull();
  });
});

describe("setoran per cicilan (semua cicilan)", () => {
  it("tiap cicilan dapat rencananya sendiri, termasuk yang jatuh temponya lebih jauh", () => {
    const items = [
      ci("a", monthly({ due_day: 12, start_date: "2027-01-01", tenor: 2, monthly_amount: 986_400 })),
      ci("b", monthly({ due_day: 25, start_date: "2027-02-01", tenor: 1, monthly_amount: 300_000 })),
    ];
    const r = installmentPlans(items, "2026-12-19");
    expect(r.map((x) => x.id)).toEqual(["a", "b"]);
    expect(r[0].due).toBe("2027-01-12");
    expect(r[0].amount).toBe(986_400);
    expect(r[0].plan?.perDay).toBe(Math.ceil(986_400 / 25)); // 19 Des s.d. 12 Jan = 25 hari
    expect(r[1].due).toBe("2027-02-25");
    expect(r[1].plan?.perDay).toBeGreaterThan(0);
  });
  it("tagihan yang sudah lewat → bayar sekarang, seluruh tunggakan", () => {
    const r = installmentPlans([ci("a", monthly({ tenor: 2 }))], "2027-01-30");
    expect(r[0].overdue).toBe(true);
    expect(r[0].plan?.now).toBe(1_000_000);
    expect(r[0].plan?.perDay).toBeNull();
  });
  it("cicilan lunas dilewati; fleksibel tanpa jatuh tempo tidak punya rencana", () => {
    const r = installmentPlans([ci("a", monthly(), 500_000), ci("f", flex())], "2026-12-19");
    expect(r.map((x) => x.id)).toEqual(["f"]);
    expect(r[0].due).toBeNull();
    expect(r[0].plan).toBeNull();
    expect(r[0].amount).toBe(1_000_000);
  });
});

describe("checkFunding", () => {
  const plan = (over: Partial<InstallmentPlan> = {}): InstallmentPlan => ({ id: "x", name: "X", due: "2026-12-25", amount: 500_000, overdue: false, plan: null, ...over });
  it("cukup bila setoran per hari x jumlah hari sampai jatuh tempo >= tagihan", () => {
    // 2026-12-19 s/d 2026-12-25 = 7 setoran harian
    const r = checkFunding(plan(), 75_000, "hari", "2026-12-19");
    expect(r.deposits).toBe(7);
    expect(r.covered).toBe(525_000);
    expect(r.enough).toBe(true);
    expect(r.shortfall).toBe(0);
  });
  it("kurang: menyebut kekurangan dan setoran minimal", () => {
    const r = checkFunding(plan(), 50_000, "hari", "2026-12-19");
    expect(r.shortfall).toBe(150_000);
    expect(r.needed).toBe(71_429);
    expect(r.enough).toBe(false);
  });
  it("tunggakan: hanya satu setoran (sekarang)", () => {
    const r = checkFunding(plan({ overdue: true, due: "2026-12-10" }), 100_000, "minggu", "2026-12-19");
    expect(r.deposits).toBe(1);
    expect(r.shortfall).toBe(400_000);
    expect(r.needed).toBe(500_000);
  });
  it("tanpa alokasi: kurang sebesar tagihan", () => {
    expect(checkFunding(plan(), 0, "bulan", "2026-12-19").shortfall).toBe(500_000);
  });
});

describe("neededPerPeriod dan tanggal mulai", () => {
  const kredivo = { amount: 1_272_770, due: "2027-01-21", overdue: false };
  it("mulai 23 Des s/d 21 Jan = 30 hari", () => {
    expect(neededPerPeriod(kredivo, "hari", "2026-12-23")).toBe(42_426);
  });
  it("mulai 25 Des s/d 21 Jan = 28 hari", () => {
    expect(neededPerPeriod(kredivo, "hari", "2026-12-25")).toBe(45_457);
  });
  it("per minggu dari 23 Des: setoran 23, 30 Des, 6, 13, 20 Jan = 5 kali", () => {
    expect(neededPerPeriod(kredivo, "minggu", "2026-12-23")).toBe(254_554);
  });
  it("tunggakan: satu setoran; tanpa jatuh tempo: 0", () => {
    expect(neededPerPeriod({ amount: 90_000, due: "2026-12-10", overdue: true }, "hari", "2026-12-01")).toBe(90_000);
    expect(neededPerPeriod({ amount: 90_000, due: null, overdue: false }, "hari", "2026-12-01")).toBe(0);
  });
  it("checkFunding memakai tanggal mulai bila diberikan", () => {
    const plan: InstallmentPlan = { id: "k", name: "K", due: "2027-01-21", amount: 1_272_770, overdue: false, plan: null };
    expect(checkFunding(plan, 0, "hari", "2026-12-25", "2026-12-23").deposits).toBe(30);
    expect(checkFunding(plan, 0, "hari", "2026-12-25").deposits).toBe(28);
  });
});

describe("effectiveDue (tanggal selesai menyisihkan)", () => {
  it("memakai yang lebih awal antara jatuh tempo dan tanggal selesai", () => {
    expect(effectiveDue("2027-02-01", "2027-01-21")).toBe("2027-01-21");
    expect(effectiveDue("2027-01-14", "2027-01-21")).toBe("2027-01-14");
  });
  it("tanpa tanggal selesai: jatuh tempo; tanpa jatuh tempo: tanggal selesai", () => {
    expect(effectiveDue("2027-02-01", null)).toBe("2027-02-01");
    expect(effectiveDue(null, "2027-01-21")).toBe("2027-01-21");
    expect(effectiveDue(null, null)).toBeNull();
  });
  it("Paylater jatuh tempo 1 Feb, selesai 21 Jan, mulai 23 Des: 30 hari", () => {
    const due = effectiveDue("2027-02-01", "2027-01-21");
    expect(neededPerPeriod({ amount: 54_400, due, overdue: false }, "hari", "2026-12-23")).toBe(1_814);
  });
});

describe("denda tidak ditambahkan ke tagihan yang belum jatuh tempo", () => {
  const item: CalcInstallment = {
    id: "x", name: "X", row: { type: "bulanan", monthly_amount: 500_000, due_day: 25, start_date: "2026-12-25", tenor: 2, late_fee: 30_000, total_debt: null, borrowed_on: null, due_on: null },
    paid: 0,
  };
  it("installmentPlans: tagihan mendatang tanpa denda, tunggakan dengan denda", () => {
    expect(installmentPlans([item], "2026-12-20")[0].amount).toBe(500_000);
    const late = installmentPlans([item], "2026-12-30")[0];
    expect(late.overdue).toBe(true);
    expect(late.amount).toBe(530_000);
  });
  it("nearestDue memakai tanggal hari ini untuk denda", () => {
    expect(nearestDue([item], "2026-12-20")?.amount).toBe(500_000);
  });
});
