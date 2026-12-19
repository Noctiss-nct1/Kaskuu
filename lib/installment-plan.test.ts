import { describe, expect, it } from "vitest";
import { checkAllocation, periodsToPayOff, simulate, splitEvenly, splitProportional, targetPlan, type PlanItem } from "./installment-plan";

// Contoh dari spesifikasi: dana harian 150.000; A 1.000.000 (70.000), B 500.000 (50.000), C 200.000 (30.000)
const items: PlanItem[] = [
  { id: "A", name: "A", remaining: 1_000_000, allocation: 70_000 },
  { id: "B", name: "B", remaining: 500_000, allocation: 50_000 },
  { id: "C", name: "C", remaining: 200_000, allocation: 30_000 },
];
const start = "2026-12-17";

describe("periodsToPayOff", () => {
  it("pembulatan ke atas", () => {
    expect(periodsToPayOff(1_000_000, 70_000)).toBe(15);
    expect(periodsToPayOff(500_000, 50_000)).toBe(10);
    expect(periodsToPayOff(200_000, 30_000)).toBe(7);
    expect(periodsToPayOff(0, 10)).toBe(0);
    expect(periodsToPayOff(100, 0)).toBeNull();
  });
});

describe("simulate tanpa pengalihan (contoh spesifikasi)", () => {
  const r = simulate(items, 150_000, "hari", start, "off");
  it("A lunas hari ke-15, B hari ke-10, C hari ke-7, semua hari ke-15", () => {
    expect(r.done.A.n).toBe(15);
    expect(r.done.B.n).toBe(10);
    expect(r.done.C.n).toBe(7);
    expect(r.periods).toBe(15);
  });
  it("pembayaran terakhir lebih kecil: A 14×70.000 + 20.000, C 6×30.000 + 20.000", () => {
    expect(r.done.A.last).toBe(20_000);
    expect(r.done.C.last).toBe(20_000);
    expect(r.done.B.last).toBe(50_000);
    expect(r.rows[13].pays.A).toBe(70_000);
    expect(r.rows[14].pays.A).toBe(20_000);
  });
  it("tanggal lunas dihitung dari tanggal mulai (pembayaran pertama = hari mulai)", () => {
    expect(r.rows[0].date).toBe("2026-12-17");
    expect(r.done.C.date).toBe("2026-12-23");
    expect(r.endDate).toBe("2026-12-31");
  });
  it("seluruh utang berkurang sampai 0 dan total tiap baris benar", () => {
    expect(r.rows[r.rows.length - 1].left).toBe(0);
    expect(r.rows[0].total).toBe(150_000);
    expect(r.rows[0].left).toBe(1_700_000 - 150_000);
    expect(r.allocated).toBe(150_000);
    expect(r.unallocated).toBe(0);
  });
});

describe("simulate dengan pengalihan alokasi bebas", () => {
  it("semua lunas hari ke-12, baik terkecil maupun terbesar dulu", () => {
    for (const mode of ["kecil", "besar"] as const) {
      const r = simulate(items, 150_000, "hari", start, mode);
      expect(r.periods).toBe(12);
      expect(r.endDate).toBe("2026-12-28");
      expect(r.rows[r.rows.length - 1].left).toBe(0);
    }
  });
  it("urutan prioritas berbeda: hari ke-7 kelebihan 10.000 diberikan ke yang berbeda", () => {
    const kecil = simulate(items, 150_000, "hari", start, "kecil").rows[6].pays;
    const besar = simulate(items, 150_000, "hari", start, "besar").rows[6].pays;
    expect(kecil.B).toBe(60_000); // B sisa 150.000 < A sisa 510.000
    expect(besar.A).toBe(80_000);
    expect(kecil.C).toBe(20_000);
  });
  it("dana yang belum dialokasikan ikut dialihkan saat pengalihan menyala", () => {
    const sedikit: PlanItem[] = [{ id: "A", name: "A", remaining: 300_000, allocation: 50_000 }];
    expect(simulate(sedikit, 100_000, "hari", start, "off").periods).toBe(6);
    expect(simulate(sedikit, 100_000, "hari", start, "kecil").periods).toBe(3);
    expect(simulate(sedikit, 100_000, "hari", start, "off").unallocated).toBe(50_000);
  });
});

describe("simulate: periode dan kasus tepi", () => {
  it("mingguan dan bulanan memakai tanggal yang sesuai", () => {
    const one: PlanItem[] = [{ id: "A", name: "A", remaining: 300_000, allocation: 100_000 }];
    expect(simulate(one, 100_000, "minggu", start, "off").rows.map((r) => r.date)).toEqual(["2026-12-17", "2026-12-24", "2026-12-31"]);
    expect(simulate(one, 100_000, "bulan", "2026-12-31", "off").rows.map((r) => r.date)).toEqual(["2026-12-31", "2027-01-31", "2027-02-28"]);
  });
  it("alokasi 0 tanpa pengalihan: cicilan itu tidak pernah lunas", () => {
    const r = simulate([...items, { id: "D", name: "D", remaining: 100_000, allocation: 0 }], 150_000, "hari", start, "off");
    expect(r.stuck).toEqual([{ id: "D", name: "D" }]);
    expect(r.periods).toBeNull();
    expect(r.endDate).toBeNull();
  });
  it("alokasi 0 dengan pengalihan menyala tetap lunas dari dana bebas", () => {
    const r = simulate([{ id: "D", name: "D", remaining: 100_000, allocation: 0 }], 50_000, "hari", start, "kecil");
    expect(r.periods).toBe(2);
    expect(r.stuck).toEqual([]);
  });
  it("sudah lunas semua", () => {
    const r = simulate([{ id: "A", name: "A", remaining: 0, allocation: 10 }], 10, "hari", start, "off");
    expect(r.periods).toBe(0);
    expect(r.rows).toEqual([]);
  });
  it("batas periode menandai hasil terpotong", () => {
    const r = simulate([{ id: "A", name: "A", remaining: 1_000_000, allocation: 1 }], 1, "hari", start, "off", 50);
    expect(r.truncated).toBe(true);
    expect(r.rows).toHaveLength(50);
  });
  it("total alokasi melebihi dana: tidak membayar lebih dari dana per periode", () => {
    const r = simulate(items, 100_000, "hari", start, "off");
    expect(r.rows[0].total).toBeLessThanOrEqual(100_000);
  });
});

describe("targetPlan (hitung terbalik)", () => {
  it("lunas dalam 10 hari: alokasi minimum per cicilan dan total", () => {
    const t = targetPlan(items, 10)!;
    expect(t.perItem.map((p) => p.min)).toEqual([100_000, 50_000, 20_000]);
    expect(t.sumMin).toBe(170_000);
    expect(t.pooledMin).toBe(170_000);
  });
  it("lunas dalam 12 hari: dengan pengalihan cukup 142.000 per hari, tanpa pengalihan 148.000", () => {
    const t = targetPlan(items, 12)!;
    expect(t.pooledMin).toBe(Math.ceil(1_700_000 / 12));
    expect(t.sumMin).toBe(Math.ceil(1_000_000 / 12) + Math.ceil(500_000 / 12) + Math.ceil(200_000 / 12));
    expect(t.pooledMin).toBeLessThanOrEqual(t.sumMin);
  });
  it("hasil hitung terbalik benar-benar melunasi tepat waktu", () => {
    const t = targetPlan(items, 12)!;
    const alloc = items.map((i, k) => ({ ...i, allocation: t.perItem[k].min }));
    expect(simulate(alloc, t.sumMin, "hari", start, "off").periods!).toBeLessThanOrEqual(12);
    expect(simulate(alloc.map((a) => ({ ...a, allocation: 0 })), t.pooledMin, "hari", start, "kecil").periods!).toBeLessThanOrEqual(12);
  });
  it("cicilan lunas dilewati dan masukan tidak valid ditolak", () => {
    expect(targetPlan([{ id: "x", name: "x", remaining: 0 }], 5)!.perItem).toEqual([]);
    expect(targetPlan(items, 0)).toBeNull();
    expect(targetPlan(items, 2.5)).toBeNull();
  });
});

describe("checkAllocation", () => {
  it("total alokasi tidak boleh melebihi dana", () => {
    expect(checkAllocation(150_000, [70_000, 50_000, 30_000])).toEqual({ ok: true, allocated: 150_000 });
    expect(checkAllocation(150_000, [100_000, 60_000]).ok).toBe(false);
    expect(checkAllocation(100, [-1]).ok).toBe(false);
    expect(checkAllocation(100, [1.5]).ok).toBe(false);
  });
});

describe("splitEvenly", () => {
  it("membagi rata 150.000 ke 3 cicilan", () => {
    expect(splitEvenly(150_000, [1_000_000, 500_000, 200_000])).toEqual([50_000, 50_000, 50_000]);
  });
  it("sisa pembulatan jatuh ke cicilan paling atas", () => {
    expect(splitEvenly(100_000, [1e6, 1e6, 1e6])).toEqual([33_334, 33_333, 33_333]);
    expect(splitEvenly(2, [1e6, 1e6, 1e6])).toEqual([1, 1, 0]);
  });
  it("tidak melebihi sisa cicilan; kelebihannya dialihkan ke yang lain", () => {
    expect(splitEvenly(150_000, [1_000_000, 500_000, 20_000])).toEqual([65_000, 65_000, 20_000]);
  });
  it("sisa dana dibiarkan bila semua cicilan sudah penuh", () => {
    expect(splitEvenly(500_000, [10_000, 20_000])).toEqual([10_000, 20_000]);
  });
  it("cicilan tanpa sisa dilewati; dana 0 atau tanpa cicilan menghasilkan 0", () => {
    expect(splitEvenly(90_000, [0, 1e6, 1e6])).toEqual([0, 45_000, 45_000]);
    expect(splitEvenly(0, [1e6])).toEqual([0]);
    expect(splitEvenly(1000, [])).toEqual([]);
  });
});

describe("splitProportional", () => {
  it("membagi sebanding dengan sisa", () => {
    expect(splitProportional(150_000, [1_000_000, 500_000, 200_000])).toEqual([88_235, 44_118, 17_647]);
  });
  it("jumlah bagian selalu sama dengan dana", () => {
    const r = splitProportional(100_000, [1e6, 1e6, 1e6]);
    expect(r.reduce((a, b) => a + b, 0)).toBe(100_000);
    expect(r).toEqual([33_334, 33_333, 33_333]);
  });
  it("dana lebih dari seluruh sisa: tiap cicilan mendapat sisanya", () => {
    expect(splitProportional(900_000, [100_000, 200_000])).toEqual([100_000, 200_000]);
  });
  it("tanpa sisa atau dana 0 menghasilkan 0", () => {
    expect(splitProportional(1000, [0, 0])).toEqual([0, 0]);
    expect(splitProportional(0, [5, 5])).toEqual([0, 0]);
  });
});

describe("splitProportional untuk bagi sesuai setoran", () => {
  it("dana cukup: tiap cicilan mendapat kebutuhannya, sisanya dibiarkan", () => {
    expect(splitProportional(300_000, [71_429, 120_000, 0])).toEqual([71_429, 120_000, 0]);
  });
  it("dana kurang: dikecilkan sebanding dengan kebutuhan, jumlah pas dengan dana", () => {
    const r = splitProportional(100_000, [60_000, 120_000, 0]);
    expect(r).toEqual([33_333, 66_667, 0]);
    expect(r.reduce((a, b) => a + b, 0)).toBe(100_000);
  });
});
