import { describe, expect, it } from "vitest";
import { priorityPlan, sortByPriority, type PriorityInput } from "./priority";

const mk = (id: string, amount: number, due: string | null, over: Partial<PriorityInput> = {}): PriorityInput => ({
  id, name: id, amount, due, overdue: false, lateFee: 0, ...over,
});

describe("sortByPriority", () => {
  it("tunggakan lebih dulu, lalu denda terbesar, lalu jatuh tempo terdekat, lalu tagihan terkecil", () => {
    const r = sortByPriority([
      mk("dekat", 500_000, "2027-01-10"),
      mk("denda", 300_000, "2027-01-30", { lateFee: 50_000 }),
      mk("telat", 900_000, "2026-12-20", { overdue: true }),
      mk("jauh-kecil", 100_000, "2027-02-10"),
      mk("jauh-besar", 800_000, "2027-02-10"),
    ]);
    expect(r.map((x) => x.id)).toEqual(["telat", "denda", "dekat", "jauh-kecil", "jauh-besar"]);
  });
});

describe("priorityPlan", () => {
  const items = [
    mk("hc", 986_400, "2027-01-12", { lateFee: 30_000 }),
    mk("kr", 1_272_770, "2027-01-21"),
    mk("kp", 1_524_476, "2027-01-14"),
  ];
  it("menutup penuh cicilan teratas dulu, sebagian untuk yang berikutnya, sisanya belum", () => {
    const p = priorityPlan(3_000_000, "2026-12-23", "hari", items);
    expect(p.rows.map((r) => [r.id, r.status, r.funded])).toEqual([
      ["hc", "penuh", 986_400],
      ["kp", "penuh", 1_524_476],
      ["kr", "sebagian", 489_124],
    ]);
    expect(p.used).toBe(3_000_000);
    expect(p.leftover).toBe(0);
    expect(p.short).toBe(783_646);
    expect(p.fullCount).toBe(2);
  });
  it("setoran per periode dihitung sampai jatuh tempo masing-masing", () => {
    const p = priorityPlan(10_000_000, "2026-12-23", "hari", items);
    const hc = p.rows.find((r) => r.id === "hc")!;
    expect(hc.deposits).toBe(21); // 23 Des s/d 12 Jan
    expect(hc.perPeriod).toBe(46_972);
    expect(p.leftover).toBe(10_000_000 - 986_400 - 1_272_770 - 1_524_476);
    expect(p.short).toBe(0);
  });
  it("tunggakan: satu setoran (bayar sekarang)", () => {
    const p = priorityPlan(1_000_000, "2026-12-23", "hari", [mk("x", 400_000, "2026-12-01", { overdue: true })]);
    expect(p.rows[0].deposits).toBe(1);
    expect(p.rows[0].perPeriod).toBe(400_000);
  });
  it("tanpa dana: semua belum; cicilan tanpa tagihan diabaikan", () => {
    const p = priorityPlan(0, "2026-12-23", "hari", [...items, mk("z", 0, "2027-01-01"), mk("f", 5000, null)]);
    expect(p.rows.every((r) => r.status === "belum" && r.perPeriod === 0)).toBe(true);
    expect(p.rows).toHaveLength(3);
  });
});
