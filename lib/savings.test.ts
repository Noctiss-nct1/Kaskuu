import { describe, expect, it } from "vitest";
import { checkGoal, goalProgress, type SavingsGoal } from "./savings";

const goal = (over: Partial<SavingsGoal> = {}): SavingsGoal => ({
  id: "g", name: "Laptop", target_amount: 3_000_000, target_date: "2027-03-01", start_amount: 0, start_date: "2026-12-01", note: null, ...over,
});

describe("goalProgress", () => {
  it("menghitung sisa, persen, dan setoran per hari/minggu/bulan", () => {
    const p = goalProgress(goal(), 600_000, "2026-12-31"); // sisa 2.400.000; 31 Des → 1 Mar = 60 hari
    expect(p.saved).toBe(600_000);
    expect(p.remaining).toBe(2_400_000);
    expect(p.pct).toBe(20);
    expect(p.plan?.perDay).toBe(Math.ceil(2_400_000 / 61)); // setoran hari ini ikut dihitung (61 kali)
    expect(p.plan?.perWeek).toBeGreaterThan(p.plan!.perDay!);
    expect(p.plan?.perMonth).toBeGreaterThan(p.plan!.perWeek!);
  });
  it("tabungan awal ikut dihitung", () => {
    const p = goalProgress(goal({ start_amount: 500_000 }), 0, "2026-12-01");
    expect(p.saved).toBe(500_000);
    expect(p.remaining).toBe(2_500_000);
  });
  it("tercapai bila terkumpul ≥ target, tanpa rencana setoran", () => {
    const p = goalProgress(goal(), 3_200_000, "2027-01-10");
    expect(p.achieved).toBe(true);
    expect(p.status).toBe("tercapai");
    expect(p.remaining).toBe(0);
    expect(p.pct).toBe(100);
    expect(p.plan).toBeNull();
  });
  it("status: sesuai jalur, tertinggal, dan terlewat", () => {
    const g = goal(); // 1 Des → 1 Mar = 90 hari; per 1 Jan (31 hari) seharusnya ± 1.033.333
    expect(goalProgress(g, 1_100_000, "2027-01-01").status).toBe("sesuai");
    expect(goalProgress(g, 200_000, "2027-01-01").status).toBe("tertinggal");
    const late = goalProgress(g, 200_000, "2027-03-05");
    expect(late.status).toBe("terlewat");
    expect(late.daysLeft).toBeLessThan(0);
  });
  it("tidak error bila target jatuh pada hari ini atau lewat", () => {
    const p = goalProgress(goal(), 100_000, "2027-03-01");
    expect(p.plan?.perDay).toBeNull();
    expect(p.plan?.now).toBe(2_900_000);
  });
});

describe("checkGoal", () => {
  const ok = { name: "Laptop", target_amount: "3.000.000", target_date: "2027-03-01", start_amount: "", note: "" };
  it("menerima isian yang benar", () => {
    const r = checkGoal(ok, "2026-12-19");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toMatchObject({ name: "Laptop", target_amount: 3_000_000, start_amount: 0 });
  });
  it("menolak isian yang salah", () => {
    expect(checkGoal({ ...ok, name: " " }, "2026-12-19")).toMatchObject({ ok: false });
    expect(checkGoal({ ...ok, target_amount: "0" }, "2026-12-19")).toMatchObject({ ok: false });
    expect(checkGoal({ ...ok, target_date: "2026-12-19" }, "2026-12-19")).toMatchObject({ ok: false });
    expect(checkGoal({ ...ok, target_date: "2027-02-30" }, "2026-12-19")).toMatchObject({ ok: false });
    expect(checkGoal({ ...ok, start_amount: "3000000" }, "2026-12-19")).toMatchObject({ ok: false });
  });
});
