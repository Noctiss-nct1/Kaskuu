import { describe, expect, it } from "vitest";
import { reserveProgress, type ReserveItem } from "./reserve";

const hc: ReserveItem = { id: "hc", allocation: 39_456, target: 500_000, due: "2026-12-31" };
const kr: ReserveItem = { id: "kr", allocation: 80_544, target: 1_524_476, due: "2027-01-14" };

describe("reserveProgress", () => {
  it("hari ke-2 menjadi dua kali setoran harian", () => {
    const r = reserveProgress(600_000, "2026-12-19", "2026-12-20", "hari", [hc, kr]);
    expect(r.deposits).toBe(2);
    expect(r.items[0].reserved).toBe(78_912);
    expect(r.items[1].reserved).toBe(161_088);
    expect(r.spent).toBe(240_000);
    expect(r.left).toBe(360_000);
  });
  it("hari pertama: setoran pertama langsung dihitung; sebelum mulai belum ada", () => {
    expect(reserveProgress(600_000, "2026-12-19", "2026-12-19", "hari", [hc]).items[0].reserved).toBe(39_456);
    const r = reserveProgress(600_000, "2026-12-25", "2026-12-19", "hari", [hc]);
    expect(r.deposits).toBe(0);
    expect(r.items[0].reserved).toBe(0);
    expect(r.left).toBe(600_000);
  });
  it("dana habis: setoran terakhir dibagi sebanding lalu berhenti; tanggal habis dilaporkan", () => {
    const a: ReserveItem = { id: "a", allocation: 100_000, target: 9e9, due: null };
    const b: ReserveItem = { id: "b", allocation: 50_000, target: 9e9, due: null };
    // 150.000 per hari, dana 400.000: dua hari penuh (300.000), hari ke-3 hanya 100.000
    const r = reserveProgress(400_000, "2026-12-19", "2026-12-25", "hari", [a, b]);
    expect(r.exhaustedOn).toBe("2026-12-21");
    expect(r.lastFullDate).toBe("2026-12-20");
    expect(r.left).toBe(0);
    expect(r.spent).toBe(400_000);
    expect(r.items.map((x) => x.reserved)).toEqual([266_667, 133_333]);
  });
  it("berhenti di target dan tidak menghitung setoran setelah jatuh tempo", () => {
    const x: ReserveItem = { id: "x", allocation: 100_000, target: 250_000, due: "2026-12-30" };
    const r = reserveProgress(1_000_000, "2026-12-19", "2026-12-25", "hari", [x]);
    expect(r.items[0].reserved).toBe(250_000);
    expect(r.items[0].full).toBe(true);
    expect(r.exhaustedOn).toBeNull();
    const y: ReserveItem = { id: "y", allocation: 10_000, target: 9e9, due: "2026-12-21" };
    expect(reserveProgress(1_000_000, "2026-12-19", "2026-12-30", "hari", [y]).items[0].reserved).toBe(30_000);
  });
  it("tanpa dana atau tanpa alokasi menghasilkan nol", () => {
    expect(reserveProgress(0, "2026-12-19", "2026-12-20", "hari", [hc]).spent).toBe(0);
    expect(reserveProgress(500, "2026-12-19", "2026-12-20", "hari", [{ ...hc, allocation: 0 }]).spent).toBe(0);
  });
  it("perkiraan pada jatuh tempo memperhitungkan dana yang terbatas", () => {
    // 100.000 per hari ke satu cicilan, jatuh tempo 5 hari lagi, tetapi dana hanya 250.000
    const x: ReserveItem = { id: "x", allocation: 100_000, target: 500_000, due: "2026-12-23" };
    const r = reserveProgress(250_000, "2026-12-19", "2026-12-19", "hari", [x]);
    expect(r.items[0].reserved).toBe(100_000);
    expect(r.items[0].projected).toBe(250_000);
    expect(r.exhaustedOn).toBe("2026-12-21");
  });
});
