import { describe, expect, it } from "vitest";
import { summarizeFlex, summarizeMonthly } from "./installments";
import { buildNotifications } from "./notifications";

const today = "2026-12-17";
const monthly = (start: string, paid = 0) => summarizeMonthly({ amount: 500_000, dueDay: 25, start, tenor: 3 }, paid, today);

describe("buildNotifications", () => {
  it("kosong bila tidak ada yang perlu diberitahu", () => {
    expect(buildNotifications({ today, pending: 0, installments: [], budgets: [] })).toEqual([]);
  });

  it("cicilan terlambat = bahaya, jatuh tempo hari ini = peringatan, 3 hari lagi = info", () => {
    const n = buildNotifications({
      today, pending: 0, budgets: [],
      installments: [
        { id: "a", name: "A", summary: monthly("2026-10-01") },                // tagihan 25 Okt & 25 Nov belum dibayar
        { id: "b", name: "B", summary: summarizeMonthly({ amount: 100_000, dueDay: 17, start: "2026-12-01", tenor: 1 }, 0, today) },
        { id: "c", name: "C", summary: summarizeMonthly({ amount: 200_000, dueDay: 20, start: "2026-12-01", tenor: 1 }, 0, today) },
        { id: "d", name: "D", summary: summarizeMonthly({ amount: 200_000, dueDay: 28, start: "2026-12-01", tenor: 1 }, 0, today) },
      ],
    });
    expect(n.map((x) => [x.id, x.level])).toEqual([["c-a", "danger"], ["c-b", "warn"], ["c-c", "info"]]);
    expect(n[0].detail).toContain("2 tagihan terlambat");
    expect(n[2].title).toBe("C jatuh tempo 3 hari lagi");
  });

  it("cicilan lunas tidak memberi notifikasi", () => {
    const lunas = monthly("2026-10-01", 1_500_000);
    expect(buildNotifications({ today, pending: 0, budgets: [], installments: [{ id: "a", name: "A", summary: lunas }] })).toEqual([]);
  });

  it("fleksibel tanpa jatuh tempo tidak mengganggu; terlambat bila lewat tanggal", () => {
    const none = summarizeFlex({ totalDebt: 1_000_000 }, 0, today);
    const late = summarizeFlex({ totalDebt: 1_000_000, dueOn: "2026-12-10" }, 0, today);
    const n = buildNotifications({ today, pending: 0, budgets: [], installments: [{ id: "n", name: "N", summary: none }, { id: "l", name: "L", summary: late }] });
    expect(n.map((x) => x.id)).toEqual(["c-l"]);
    expect(n[0].level).toBe("danger");
  });

  it("anggaran: 80% peringatan, 100% bahaya, di bawah 80% diam", () => {
    const n = buildNotifications({
      today, pending: 0, installments: [],
      budgets: [
        { id: "1", name: "Makan", icon: "🍜", used: 800_000, limit: 1_000_000 },
        { id: "2", name: "Hiburan", icon: "🎬", used: 1_200_000, limit: 1_000_000 },
        { id: "3", name: "Belanja", icon: "🛍️", used: 100_000, limit: 1_000_000 },
      ],
    });
    expect(n.map((x) => [x.id, x.level])).toEqual([["b-2", "danger"], ["b-1", "warn"]]);
  });

  it("transaksi perlu ditinjau ikut, diurutkan setelah yang berbahaya", () => {
    const n = buildNotifications({
      today, pending: 4, installments: [],
      budgets: [{ id: "2", name: "Hiburan", icon: "🎬", used: 2, limit: 1 }],
    });
    expect(n.map((x) => x.id)).toEqual(["b-2", "pending"]);
    expect(n[1].title).toBe("4 transaksi perlu ditinjau");
  });
});
